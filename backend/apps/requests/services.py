import logging
from datetime import timedelta

from django.conf import settings
from django.db import transaction
from django.utils import timezone

from apps.common.exceptions import BusinessRuleError
from apps.common.notifications import notify
from apps.requests.constants import HELPER_TRANSITIONS, RequestStatus, RequestType
from apps.requests.models import Request
from apps.requests.references import generate_reference_number
from apps.subscriptions import services as subscription_services

logger = logging.getLogger("apps.requests")


def earliest_allowed_deadline():
    return timezone.now() + timedelta(days=settings.MIN_DEADLINE_DAYS)


def validate_deadline(deadline) -> None:
    """Enforced on the server. The frontend copy of this rule is advisory only."""
    if deadline is None:
        raise BusinessRuleError("A deadline is required.")
    minimum = earliest_allowed_deadline()
    if deadline < minimum:
        raise BusinessRuleError(
            f"Deadline must be at least {settings.MIN_DEADLINE_DAYS} days from now "
            f"(no earlier than {minimum.date().isoformat()})."
        )


@transaction.atomic
def create_request(*, student, request_type: str, title: str, description: str,
                   requirements: str, deadline, priority: str,
                   integrity_acknowledged: bool) -> Request:
    """Create a request and consume one unit of entitlement atomically."""
    if not integrity_acknowledged:
        raise BusinessRuleError(
            "You must acknowledge the academic integrity statement to continue."
        )

    validate_deadline(deadline)

    # Locks the subscription row, so two concurrent submissions cannot both pass.
    subscription = subscription_services.consume_entitlement(student, request_type)

    obj = Request.objects.create(
        reference_number=generate_reference_number(request_type),
        student=student,
        subscription=subscription,
        request_type=request_type,
        title=title,
        description=description,
        requirements=requirements,
        deadline=deadline,
        priority=priority,
        status=RequestStatus.SUBMITTED,
        integrity_acknowledged=True,
        integrity_acknowledged_at=timezone.now(),
    )

    logger.info("Request %s created by user %s", obj.reference_number, student.id)
    notify("request_submitted", student.email,
           reference=obj.reference_number, title=obj.title)
    return obj


def assign_helper(request_obj: Request, helper) -> Request:
    if helper is not None and not helper.is_helper:
        raise BusinessRuleError("Only helper accounts can be assigned to a request.")

    request_obj.helper = helper
    if helper is not None and request_obj.status in (
        RequestStatus.SUBMITTED, RequestStatus.UNDER_REVIEW
    ):
        request_obj.status = RequestStatus.ASSIGNED
    request_obj.save(update_fields=["helper", "status", "updated_at"])

    logger.info("Request %s assigned to helper %s", request_obj.reference_number,
                getattr(helper, "id", None))
    if helper is not None:
        notify("helper_assigned", request_obj.student.email,
               reference=request_obj.reference_number, title=request_obj.title,
               helper=helper.display_name)
    return request_obj


def change_status(request_obj: Request, new_status: str, *, actor) -> Request:
    """Apply a status transition. Helpers are limited to the allowed graph."""
    if new_status == request_obj.status:
        return request_obj

    if actor.is_helper:
        allowed = HELPER_TRANSITIONS.get(request_obj.status, [])
        if new_status not in allowed:
            readable = ", ".join(allowed) or "no further changes"
            raise BusinessRuleError(
                f"Cannot move from {request_obj.status} to {new_status}. Allowed: {readable}."
            )

    request_obj.status = new_status
    fields = ["status", "updated_at"]
    if new_status == RequestStatus.COMPLETED:
        request_obj.completed_at = timezone.now()
        fields.append("completed_at")
    request_obj.save(update_fields=fields)

    logger.info("Request %s status -> %s (actor %s)",
                request_obj.reference_number, new_status, actor.id)

    event = "request_completed" if new_status == RequestStatus.COMPLETED else "status_changed"
    notify(event, request_obj.student.email,
           reference=request_obj.reference_number, title=request_obj.title,
           status=request_obj.get_status_display())
    return request_obj


def cancel_request(request_obj: Request, *, refund_entitlement: bool = True) -> Request:
    """Admin-side cancellation. Optionally returns the consumed allowance."""
    if request_obj.status == RequestStatus.CANCELLED:
        return request_obj

    request_obj.status = RequestStatus.CANCELLED
    request_obj.save(update_fields=["status", "updated_at"])

    if refund_entitlement and request_obj.subscription_id:
        subscription_services.release_entitlement(
            request_obj.subscription, request_obj.request_type
        )
    logger.info("Request %s cancelled", request_obj.reference_number)
    return request_obj


__all__ = [
    "RequestType",
    "assign_helper",
    "cancel_request",
    "change_status",
    "create_request",
    "earliest_allowed_deadline",
    "validate_deadline",
]
