"""The acceptance scenario, start to finish."""
import hashlib
import hmac
import json
from datetime import timedelta

import pytest
from django.conf import settings
from django.core.files.uploadedfile import SimpleUploadedFile
from django.utils import timezone
from rest_framework.test import APIClient

from apps.accounts.constants import UserRole
from apps.accounts.models import User
from apps.payments.models import Payment
from apps.requests import services
from apps.requests.models import Request

pytestmark = pytest.mark.django_db

PASSWORD = "Correct-Horse-9182"
PDF = b"%PDF-1.7\n" + b"0" * 256


def bearer(client, email, password=PASSWORD) -> APIClient:
    response = client.post("/api/v1/auth/login/",
                           {"email": email, "password": password}, format="json")
    session = APIClient()
    session.credentials(HTTP_AUTHORIZATION=f"Bearer {response.data['data']['access']}")
    return session


def test_the_full_journey(api):
    # 1. The student registers.
    registration = api.post("/api/v1/auth/register/", {
        "email": "priya@example.com",
        "password": PASSWORD,
        "password_confirm": PASSWORD,
        "full_name": "Priya Rahman",
    }, format="json")
    assert registration.status_code == 201

    # 2. And signs in.
    student_client = bearer(api, "priya@example.com")

    # 3. Buys a subscription. It is not active yet.
    checkout = student_client.post("/api/v1/subscriptions/", {"plan": "YEARLY"},
                                   format="json")
    transaction_id = checkout.data["data"]["checkout"]["transaction_id"]
    assert checkout.data["data"]["subscription"]["status"] == "PENDING"

    # 4. The gateway confirms payment server-to-server.
    body = json.dumps({"transaction_id": transaction_id, "status": "succeeded",
                       "amount": "999.00", "currency": "USD"}).encode()
    signature = hmac.new(settings.PAYMENT_WEBHOOK_SECRET.encode(), body,
                         hashlib.sha256).hexdigest()
    assert api.post("/api/v1/payments/webhook/", data=body,
                    content_type="application/json",
                    HTTP_X_PAYMENT_SIGNATURE=signature).status_code == 200

    # 5. The student sees their entitlement.
    dashboard = student_client.get("/api/v1/dashboard/student/")
    assert dashboard.data["data"]["assignments_remaining"] == 24
    assert dashboard.data["data"]["projects_remaining"] == 1

    # 6. A deadline inside five days is refused.
    too_soon = student_client.post("/api/v1/requests/", {
        "request_type": "ASSIGNMENT",
        "title": "Econometrics problem set",
        "description": "Panel data question.",
        "requirements": "Explain the fixed effects intuition.",
        "deadline": (timezone.now() + timedelta(days=2)).isoformat(),
        "integrity_acknowledged": True,
    }, format="json")
    assert too_soon.status_code == 400

    # 7. A valid request is created and gets a reference number.
    created = student_client.post("/api/v1/requests/", {
        "request_type": "ASSIGNMENT",
        "title": "Econometrics problem set",
        "description": "Panel data question.",
        "requirements": "Explain the fixed effects intuition.",
        "deadline": (timezone.now() + timedelta(days=14)).isoformat(),
        "integrity_acknowledged": True,
    }, format="json")
    assert created.status_code == 201
    request_id = created.data["data"]["id"]
    reference = created.data["data"]["reference_number"]
    assert reference.startswith("ASS-")

    # 8. Supporting material is uploaded.
    upload = student_client.post(f"/api/v1/requests/{request_id}/files/", {
        "file": SimpleUploadedFile("problem-set.pdf", PDF, content_type="application/pdf"),
    }, format="multipart")
    assert upload.status_code == 201

    # 9. An administrator assigns a helper.
    helper = User.objects.create_user(email="tutor@example.com", password=PASSWORD,
                                      role=UserRole.HELPER, full_name="Dr Tutor")
    services.assign_helper(Request.objects.get(pk=request_id), helper)

    # 10. The helper picks it up and moves it forward.
    helper_client = bearer(api, "tutor@example.com")
    assert helper_client.get(f"/api/v1/requests/{request_id}/").status_code == 200
    assert helper_client.post(f"/api/v1/requests/{request_id}/status/",
                              {"status": "IN_PROGRESS"}, format="json").status_code == 200

    # 11. The student sees the new status.
    assert student_client.get(
        f"/api/v1/requests/{request_id}/"
    ).data["data"]["status"] == "IN_PROGRESS"

    # 12. The student asks for a discussion.
    discussion = student_client.post("/api/v1/discussions/", {
        "request": request_id,
        "reason": "I do not follow the within-transformation.",
    }, format="json")
    discussion_id = discussion.data["data"]["id"]

    # 13. The helper schedules a Zoom meeting.
    scheduled = helper_client.post(f"/api/v1/discussions/{discussion_id}/schedule/", {
        "scheduled_at": (timezone.now() + timedelta(days=1)).isoformat(),
    }, format="json")
    assert scheduled.status_code == 200

    # 14. The password is exactly reference_number_student_id.
    student = User.objects.get(email="priya@example.com")
    assert scheduled.data["data"]["zoom_password"] == f"{reference}_{student.id}"
    assert scheduled.data["data"]["zoom_join_url"]

    # 15. The helper posts support material.
    helper_upload = helper_client.post(f"/api/v1/requests/{request_id}/files/", {
        "file": SimpleUploadedFile("annotated-feedback.pdf", PDF,
                                   content_type="application/pdf"),
        "category": "FINAL_MATERIAL",
    }, format="multipart")
    assert helper_upload.status_code == 201
    final_file_id = helper_upload.data["data"]["id"]

    # 16. The student downloads it.
    download = student_client.get(f"/api/v1/files/{final_file_id}/download/")
    assert download.status_code == 200
    assert b"".join(download.streaming_content) == PDF

    # 17. The request is completed.
    helper_client.post(f"/api/v1/requests/{request_id}/status/",
                       {"status": "READY_FOR_REVIEW"}, format="json")
    completed = helper_client.post(f"/api/v1/requests/{request_id}/status/",
                                   {"status": "COMPLETED"}, format="json")
    assert completed.status_code == 200
    assert completed.data["data"]["completed_at"]

    # 18. Entitlement is accounted for exactly once.
    final = student_client.get("/api/v1/dashboard/student/")
    assert final.data["data"]["assignments_remaining"] == 23
    assert final.data["data"]["projects_remaining"] == 1
    assert Payment.objects.filter(status="SUCCEEDED").count() == 1
