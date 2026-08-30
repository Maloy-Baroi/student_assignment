"""Subscription lifecycle and entitlement accounting.

Entitlement is consumed under a row lock so two concurrent submissions cannot
spend the same allowance.
"""
import logging
from datetime import timedelta

from django.db import transaction
from django.utils import timezone

from apps.common.exceptions import BusinessRuleError, EntitlementError
from apps.common.notifications import notify
from apps.subscriptions.constants import PaymentStatus, SubscriptionStatus
from apps.subscriptions.models import Subscription
from apps.subscriptions.plans import get_plan

logger = logging.getLogger("apps.subscriptions")

ASSIGNMENT = "ASSIGNMENT"
PROJECT = "PROJECT"


def get_active_subscription(user) -> Subscription | None:
    subscription = (
        Subscription.objects.filter(user=user, status=SubscriptionStatus.ACTIVE)
        .order_by("-created_at")
        .first()
    )
    if subscription and not subscription.is_currently_active:
        expire(subscription)
        return None
    return subscription


def expire(subscription: Subscription) -> None:
    subscription.status = SubscriptionStatus.EXPIRED
    subscription.save(update_fields=["status", "updated_at"])
    logger.info("Subscription %s expired", subscription.id)


def create_pending_subscription(user, plan_code: str) -> Subscription:
    """Create an unpaid subscription. It stays inactive until payment verifies."""
    plan = get_plan(plan_code)

    if get_active_subscription(user) is not None:
        raise BusinessRuleError("You already have an active subscription.")

    pending = Subscription.objects.filter(
        user=user, plan=plan_code, status=SubscriptionStatus.PENDING
    ).first()
    if pending is not None:
        return pending

    return Subscription.objects.create(
        user=user,
        plan=plan.code,
        status=SubscriptionStatus.PENDING,
        payment_status=PaymentStatus.UNPAID,
        assignment_limit=plan.assignment_limit,
        project_limit=plan.project_limit,
    )


@transaction.atomic
def activate(subscription: Subscription) -> Subscription:
    """Activate a subscription after payment has been verified server-side."""
    subscription = Subscription.objects.select_for_update().get(pk=subscription.pk)

    if subscription.status == SubscriptionStatus.ACTIVE:
        return subscription

    plan = get_plan(subscription.plan)
    now = timezone.now()

    # Retire any other active subscription so the unique constraint holds.
    Subscription.objects.filter(
        user=subscription.user, status=SubscriptionStatus.ACTIVE
    ).exclude(pk=subscription.pk).update(
        status=SubscriptionStatus.EXPIRED, updated_at=now
    )

    subscription.status = SubscriptionStatus.ACTIVE
    subscription.payment_status = PaymentStatus.PAID
    subscription.start_date = now
    subscription.end_date = now + timedelta(days=plan.duration_days)
    subscription.assignment_limit = plan.assignment_limit
    subscription.project_limit = plan.project_limit
    subscription.save()

    logger.info("Subscription %s activated for user %s", subscription.id, subscription.user_id)
    notify(
        "subscription_activated",
        subscription.user.email,
        plan=plan.name,
        end_date=subscription.end_date.date().isoformat(),
    )
    return subscription


def check_entitlement(subscription: Subscription | None, request_type: str) -> None:
    """Raise EntitlementError unless the subscription covers one more request."""
    if subscription is None:
        raise EntitlementError("You need an active subscription before submitting a request.")
    if not subscription.is_currently_active:
        raise EntitlementError("Your subscription is not active.")

    plan = get_plan(subscription.plan)

    if request_type == ASSIGNMENT:
        if plan.exclusive and subscription.projects_used > 0:
            raise EntitlementError(
                f"The {plan.name} plan covers either assignments or one project, "
                "and your project allowance has been used."
            )
        if subscription.assignments_remaining <= 0:
            raise EntitlementError("You have used all assignments included in your plan.")
    elif request_type == PROJECT:
        if plan.exclusive and subscription.assignments_used > 0:
            raise EntitlementError(
                f"The {plan.name} plan covers either assignments or one project, "
                "and you have already used an assignment."
            )
        if subscription.projects_remaining <= 0:
            raise EntitlementError("You have used the project included in your plan.")
    else:  # pragma: no cover - serializer restricts the choices
        raise BusinessRuleError("Unknown request type.")


def consume_entitlement(user, request_type: str) -> Subscription:
    """Lock the active subscription, verify entitlement, and consume one unit.

    Must be called inside an atomic block together with request creation.
    """
    subscription = (
        Subscription.objects.select_for_update()
        .filter(user=user, status=SubscriptionStatus.ACTIVE)
        .order_by("-created_at")
        .first()
    )
    check_entitlement(subscription, request_type)

    if request_type == ASSIGNMENT:
        subscription.assignments_used += 1
        subscription.save(update_fields=["assignments_used", "updated_at"])
    else:
        subscription.projects_used += 1
        subscription.save(update_fields=["projects_used", "updated_at"])

    return subscription


def release_entitlement(subscription: Subscription, request_type: str) -> None:
    """Give an allowance back, e.g. when an admin cancels a request."""
    with transaction.atomic():
        locked = Subscription.objects.select_for_update().get(pk=subscription.pk)
        if request_type == ASSIGNMENT and locked.assignments_used > 0:
            locked.assignments_used -= 1
            locked.save(update_fields=["assignments_used", "updated_at"])
        elif request_type == PROJECT and locked.projects_used > 0:
            locked.projects_used -= 1
            locked.save(update_fields=["projects_used", "updated_at"])
