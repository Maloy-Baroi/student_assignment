"""Development provider.

Behaves like a real gateway: it issues a transaction id, and activation only
happens when a signed webhook arrives. The signature uses the same HMAC scheme
a real provider would, so the verification path is exercised in development.
"""
import hashlib
import hmac
import json
import logging
import uuid
from decimal import Decimal

from django.conf import settings

from apps.payments.providers.base import (
    CheckoutSession,
    PaymentProvider,
    PaymentVerificationError,
    WebhookEvent,
)

logger = logging.getLogger("apps.payments")

SIGNATURE_HEADER = "HTTP_X_PAYMENT_SIGNATURE"


def sign(body: bytes) -> str:
    return hmac.new(
        settings.PAYMENT_WEBHOOK_SECRET.encode(), body, hashlib.sha256
    ).hexdigest()


class MockPaymentProvider(PaymentProvider):
    code = "mock"

    def create_checkout(self, payment) -> CheckoutSession:
        transaction_id = f"mock_{uuid.uuid4().hex[:20]}"
        logger.info("Mock checkout opened for payment %s", payment.id)
        return CheckoutSession(
            transaction_id=transaction_id,
            redirect_url=None,
            instructions=(
                "Development provider. Post a signed event to "
                "/api/v1/payments/webhook/ to settle this payment. "
                "See README > Simulating a payment."
            ),
            extra={"amount": str(payment.amount), "currency": payment.currency},
        )

    def parse_webhook(self, request) -> WebhookEvent:
        signature = request.META.get(SIGNATURE_HEADER, "")
        expected = sign(request.body)
        if not signature or not hmac.compare_digest(signature, expected):
            raise PaymentVerificationError("Invalid webhook signature.")

        try:
            payload = json.loads(request.body.decode() or "{}")
        except ValueError as exc:
            raise PaymentVerificationError("Malformed webhook body.") from exc

        transaction_id = payload.get("transaction_id")
        if not transaction_id:
            raise PaymentVerificationError("Webhook is missing transaction_id.")

        amount = payload.get("amount")
        return WebhookEvent(
            transaction_id=transaction_id,
            succeeded=payload.get("status") == "succeeded",
            amount=Decimal(str(amount)) if amount is not None else None,
            currency=payload.get("currency"),
            raw=payload,
        )

    def fetch_status(self, transaction_id: str) -> bool:
        # A real provider would call its API here.
        return False
