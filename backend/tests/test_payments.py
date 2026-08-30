import hashlib
import hmac
import json

import pytest
from django.conf import settings

from apps.payments.models import Payment, PaymentState
from apps.subscriptions import services as subscription_services
from apps.subscriptions.constants import SubscriptionStatus
from apps.subscriptions.plans import PlanCode

pytestmark = pytest.mark.django_db


def signed(client, payload: dict):
    body = json.dumps(payload).encode()
    signature = hmac.new(
        settings.PAYMENT_WEBHOOK_SECRET.encode(), body, hashlib.sha256
    ).hexdigest()
    return client.post(
        "/api/v1/payments/webhook/",
        data=body,
        content_type="application/json",
        HTTP_X_PAYMENT_SIGNATURE=signature,
    )


def open_checkout(client) -> Payment:
    response = client.post("/api/v1/subscriptions/", {"plan": "MONTHLY"}, format="json")
    assert response.status_code == 201
    return Payment.objects.get(transaction_id=response.data["data"]["checkout"]["transaction_id"])


def test_checkout_opens_a_pending_payment(auth, student):
    payment = open_checkout(auth(student))
    assert payment.status == PaymentState.PENDING
    assert str(payment.amount) == "199.00"


def test_subscription_activates_only_after_a_verified_webhook(api, auth, student):
    client = auth(student)
    payment = open_checkout(client)

    assert payment.subscription.status == SubscriptionStatus.PENDING

    response = signed(api, {
        "transaction_id": payment.transaction_id,
        "status": "succeeded",
        "amount": "199.00",
        "currency": "USD",
    })
    assert response.status_code == 200

    payment.refresh_from_db()
    payment.subscription.refresh_from_db()
    assert payment.status == PaymentState.SUCCEEDED
    assert payment.subscription.status == SubscriptionStatus.ACTIVE


def test_unsigned_webhook_is_rejected(api, auth, student):
    payment = open_checkout(auth(student))

    response = api.post("/api/v1/payments/webhook/", {
        "transaction_id": payment.transaction_id,
        "status": "succeeded",
    }, format="json")

    assert response.status_code == 400
    payment.subscription.refresh_from_db()
    assert payment.subscription.status == SubscriptionStatus.PENDING


def test_webhook_with_a_wrong_signature_is_rejected(api, auth, student):
    payment = open_checkout(auth(student))
    response = api.post(
        "/api/v1/payments/webhook/",
        data=json.dumps({"transaction_id": payment.transaction_id, "status": "succeeded"}),
        content_type="application/json",
        HTTP_X_PAYMENT_SIGNATURE="deadbeef",
    )
    assert response.status_code == 400


def test_amount_mismatch_does_not_activate(api, auth, student):
    payment = open_checkout(auth(student))
    signed(api, {
        "transaction_id": payment.transaction_id,
        "status": "succeeded",
        "amount": "1.00",
    })
    payment.refresh_from_db()
    payment.subscription.refresh_from_db()
    assert payment.status == PaymentState.FAILED
    assert payment.subscription.status == SubscriptionStatus.PENDING


def test_duplicate_webhooks_are_idempotent(api, auth, student):
    payment = open_checkout(auth(student))
    event = {"transaction_id": payment.transaction_id, "status": "succeeded", "amount": "199.00"}

    signed(api, event)
    signed(api, event)

    payment.subscription.refresh_from_db()
    assert payment.subscription.assignments_used == 0
    assert payment.subscription.status == SubscriptionStatus.ACTIVE


def test_a_student_cannot_activate_their_own_subscription(auth, student):
    client = auth(student)
    payment = open_checkout(client)

    # No endpoint accepts a client-declared payment status.
    response = client.post(f"/api/v1/payments/{payment.id}/", {"status": "SUCCEEDED"},
                           format="json")
    assert response.status_code in (404, 405)
    payment.subscription.refresh_from_db()
    assert payment.subscription.status == SubscriptionStatus.PENDING


def test_a_user_only_sees_their_own_payments(auth, student, other_student):
    open_checkout(auth(student))
    response = auth(other_student).get("/api/v1/payments/")
    assert response.data["data"]["count"] == 0


def test_work_based_plan_waits_for_a_quote(auth, student):
    response = auth(student).post("/api/v1/subscriptions/", {"plan": "WORK_BASED"},
                                  format="json")
    assert response.status_code == 201
    assert response.data["data"]["checkout"]["status"] == "quote_required"
    assert Payment.objects.count() == 0


def test_work_based_checkout_opens_once_a_quote_is_set(auth, student):
    subscription = subscription_services.create_pending_subscription(
        student, PlanCode.WORK_BASED
    )
    subscription.quoted_amount = "450.00"
    subscription.save(update_fields=["quoted_amount"])

    from apps.payments.services import start_checkout

    checkout = start_checkout(subscription)
    assert checkout["status"] == "pending"
    assert checkout["amount"] == "450.00"
