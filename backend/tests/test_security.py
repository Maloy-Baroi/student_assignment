"""Authorisation boundaries. Every one of these must stay red-line."""
import pytest

from apps.requests import services
from apps.requests.models import Request
from apps.subscriptions.plans import PlanCode

pytestmark = pytest.mark.django_db


@pytest.fixture
def submitted_request(auth, student, active_subscription, request_payload):
    active_subscription(student, PlanCode.YEARLY)
    auth(student).post("/api/v1/requests/", request_payload, format="json")
    return Request.objects.get()


def test_a_student_cannot_read_another_students_request(auth, other_student,
                                                        submitted_request):
    response = auth(other_student).get(f"/api/v1/requests/{submitted_request.id}/")
    assert response.status_code == 404


def test_a_student_cannot_list_another_students_requests(auth, other_student,
                                                         submitted_request):
    response = auth(other_student).get("/api/v1/requests/")
    assert response.data["data"]["count"] == 0


def test_an_unassigned_helper_cannot_read_a_request(auth, helper, submitted_request):
    assert auth(helper).get(f"/api/v1/requests/{submitted_request.id}/").status_code == 404


def test_an_assigned_helper_can_read_their_request(auth, helper, submitted_request):
    services.assign_helper(submitted_request, helper)
    response = auth(helper).get(f"/api/v1/requests/{submitted_request.id}/")
    assert response.status_code == 200


def test_a_helper_cannot_reach_a_request_assigned_to_someone_else(auth, helper,
                                                                  other_helper,
                                                                  submitted_request):
    services.assign_helper(submitted_request, helper)
    assert auth(other_helper).get(
        f"/api/v1/requests/{submitted_request.id}/"
    ).status_code == 404


def test_a_helper_cannot_change_the_status_of_an_unrelated_request(auth, other_helper,
                                                                   helper,
                                                                   submitted_request):
    services.assign_helper(submitted_request, helper)
    response = auth(other_helper).post(
        f"/api/v1/requests/{submitted_request.id}/status/",
        {"status": "IN_PROGRESS"}, format="json",
    )
    assert response.status_code == 404


def test_a_student_cannot_assign_themselves_a_helper(auth, student, helper,
                                                     submitted_request):
    auth(student).post("/api/v1/requests/", {"helper": helper.id}, format="json")
    submitted_request.refresh_from_db()
    assert submitted_request.helper is None


def test_a_helper_cannot_submit_a_request(auth, helper, request_payload):
    response = auth(helper).post("/api/v1/requests/", request_payload, format="json")
    assert response.status_code == 400
    assert Request.objects.count() == 0


def test_a_student_cannot_read_another_students_subscription(auth, other_student,
                                                             student, active_subscription):
    subscription = active_subscription(student, PlanCode.YEARLY)
    response = auth(other_student).get("/api/v1/subscriptions/")
    ids = [row["id"] for row in response.data["data"]["results"]]
    assert str(subscription.id) not in ids


def test_an_admin_sees_every_request(auth, admin_user, submitted_request):
    response = auth(admin_user).get("/api/v1/requests/")
    assert response.data["data"]["count"] == 1


def test_errors_do_not_leak_internals(auth, other_student, submitted_request):
    response = auth(other_student).get(f"/api/v1/requests/{submitted_request.id}/")
    body = str(response.data)
    assert "Traceback" not in body
    assert "student@example.com" not in body


def test_every_response_uses_the_same_envelope(auth, student, submitted_request):
    ok = auth(student).get(f"/api/v1/requests/{submitted_request.id}/")
    bad = auth(student).get("/api/v1/requests/00000000-0000-0000-0000-000000000000/")

    for response in (ok, bad):
        assert set(response.data) == {"success", "message", "data", "errors"}
    assert ok.data["success"] is True
    assert bad.data["success"] is False
