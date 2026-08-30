import logging
from decimal import Decimal

from django.db import transaction
from django.utils import timezone

from apps.common.exceptions import BusinessRuleError
from apps.payments.models import Payment, PaymentState
from apps.payments.providers import get_provider
from apps.subscriptions import services as subscription_services
from apps.subscriptions.constants import SubscriptionStatus
from apps.subscriptions.plans import get_plan

logger = logging.getLogger("apps.payments")


def _amount_for(subscription) -> Decimal:
    plan = get_plan(subscription.plan)
    if plan.requires_quote:
        if subscription.quoted_amount is None:
            raise BusinessRuleError(
                "This plan is priced after a discussion. An administrator will "
                "set the agreed amount before payment can be taken."
            )
        return subscription.quoted_amount
    return plan.price


def start_checkout(subscription) -> dict:
    """Create (or reuse) a pending payment and open a provider checkout."""
    plan = get_plan(subscription.plan)

    if plan.requires_quote and subscription.quoted_amount is None:
        return {
            "status": "quote_required",
            "message": (
                "We will contact you to agree a price for this work. "
                "Payment opens once the amount is set."
            ),
        }

    existing = Payment.objects.filter(
        subscription=subscription, status=PaymentState.PENDING
    ).first()
    if existing is not None:
        return {
            "status": "pending",
            "payment_id": str(existing.id),
            "transaction_id": existing.transaction_id,
            "amount": str(existing.amount),
            "currency": existing.currency,
        }

    provider = get_provider()
    amount = _amount_for(subscription)

    payment = Payment(
        user=subscription.user,
        subscription=subscription,
        amount=amount,
        currency=plan.currency,
        provider=provider.code,
        transaction_id="",
        status=PaymentState.PENDING,
    )
    session = provider.create_checkout(payment)
    payment.transaction_id = session.transaction_id
    payment.save()

    logger.info("Payment %s opened for subscription %s", payment.id, subscription.id)
    return {
        "status": "pending",
        "payment_id": str(payment.id),
        "transaction_id": payment.transaction_id,
        "amount": str(payment.amount),
        "currency": payment.currency,
        "redirect_url": session.redirect_url,
        "instructions": session.instructions,
    }


@transaction.atomic
def settle_payment(event) -> Payment | None:
    """Apply a verified provider event. Idempotent."""
    payment = (
        Payment.objects.select_for_update()
        .select_related("subscription")
        .filter(transaction_id=event.transaction_id)
        .first()
    )
    if payment is None:
        logger.warning("Webhook for unknown transaction")
        return None

    if payment.status != PaymentState.PENDING:
        logger.info("Payment %s already settled; ignoring duplicate event", payment.id)
        return payment

    if not event.succeeded:
        payment.status = PaymentState.FAILED
        payment.processed_at = timezone.now()
        payment.save(update_fields=["status", "processed_at", "updated_at"])
        logger.info("Payment %s failed", payment.id)
        return payment

    if event.amount is not None and event.amount != payment.amount:
        payment.status = PaymentState.FAILED
        payment.processed_at = timezone.now()
        payment.save(update_fields=["status", "processed_at", "updated_at"])
        logger.error("Payment %s amount mismatch; refusing to activate", payment.id)
        return payment

    payment.status = PaymentState.SUCCEEDED
    payment.processed_at = timezone.now()
    payment.save(update_fields=["status", "processed_at", "updated_at"])

    subscription = payment.subscription
    if subscription.status != SubscriptionStatus.ACTIVE:
        subscription_services.activate(subscription)

    logger.info("Payment %s succeeded; subscription %s activated",
                payment.id, subscription.id)
    return payment
