from datetime import timedelta

import pytest
from django.utils import timezone

from apps.meetings.models import DiscussionRequest
from apps.requests import services
from apps.requests.models import Request
from apps.subscriptions.plans import PlanCode

pytestmark = pytest.mark.django_db


@pytest.fixture
def assigned_request(auth, student, helper, active_subscription, request_payload):
    active_subscription(student, PlanCode.YEARLY)
    auth(student).post("/api/v1/requests/", request_payload, format="json")
    obj = Request.objects.get()
    services.assign_helper(obj, helper)
    obj.refresh_from_db()
    return obj


def open_discussion(client, request_obj):
    return client.post("/api/v1/discussions/", {
        "request": str(request_obj.id),
        "reason": "I would like to talk through the methodology section.",
    }, format="json")


def test_a_student_opens_a_discussion(auth, student, assigned_request):
    response = open_discussion(auth(student), assigned_request)

    assert response.status_code == 201
    assert response.data["data"]["status"] == "REQUESTED"

    assigned_request.refresh_from_db()
    assert assigned_request.status == "DISCUSSION_REQUESTED"


def test_a_discussion_needs_an_assigned_helper(auth, student, active_subscription,
                                               request_payload):
    active_subscription(student, PlanCode.YEARLY)
    auth(student).post("/api/v1/requests/", request_payload, format="json")
    obj = Request.objects.get()

    response = open_discussion(auth(student), obj)
    assert response.status_code == 400


def test_only_one_discussion_stays_open(auth, student, assigned_request):
    client = auth(student)
    open_discussion(client, assigned_request)
    assert open_discussion(client, assigned_request).status_code == 400


def test_a_student_cannot_open_a_discussion_on_someone_elses_request(auth, other_student,
                                                                     assigned_request):
    assert open_discussion(auth(other_student), assigned_request).status_code == 404


def test_the_helper_schedules_a_zoom_meeting(auth, student, helper, assigned_request):
    discussion_id = open_discussion(auth(student), assigned_request).data["data"]["id"]
    when = (timezone.now() + timedelta(days=1)).isoformat()

    response = auth(helper).post(f"/api/v1/discussions/{discussion_id}/schedule/",
                                 {"scheduled_at": when, "duration_minutes": 45},
                                 format="json")
    assert response.status_code == 200
    data = response.data["data"]
    assert data["status"] == "SCHEDULED"
    assert data["zoom_meeting_id"]
    assert data["zoom_join_url"].startswith("https://")

    assigned_request.refresh_from_db()
    assert assigned_request.status == "DISCUSSION_SCHEDULED"


def test_the_meeting_password_follows_the_required_pattern(auth, student, helper,
                                                           assigned_request):
    discussion_id = open_discussion(auth(student), assigned_request).data["data"]["id"]
    when = (timezone.now() + timedelta(days=1)).isoformat()

    response = auth(helper).post(f"/api/v1/discussions/{discussion_id}/schedule/",
                                 {"scheduled_at": when}, format="json")

    expected = f"{assigned_request.reference_number}_{assigned_request.student_id}"
    assert response.data["data"]["zoom_password"] == expected


def test_the_student_cannot_choose_the_password(auth, student, helper, assigned_request):
    discussion_id = open_discussion(auth(student), assigned_request).data["data"]["id"]
    when = (timezone.now() + timedelta(days=1)).isoformat()

    # Students cannot schedule at all, let alone set a password.
    assert auth(student).post(f"/api/v1/discussions/{discussion_id}/schedule/",
                              {"scheduled_at": when, "zoom_password": "chosen"},
                              format="json").status_code == 400

    auth(helper).post(f"/api/v1/discussions/{discussion_id}/schedule/",
                      {"scheduled_at": when, "zoom_password": "chosen"}, format="json")

    discussion = DiscussionRequest.objects.get()
    assert discussion.zoom_password != "chosen"
    assert discussion.zoom_password == assigned_request.zoom_password()


def test_an_unrelated_helper_cannot_schedule(auth, student, other_helper,
                                             assigned_request):
    discussion_id = open_discussion(auth(student), assigned_request).data["data"]["id"]
    when = (timezone.now() + timedelta(days=1)).isoformat()

    assert auth(other_helper).post(f"/api/v1/discussions/{discussion_id}/schedule/",
                                   {"scheduled_at": when}, format="json").status_code == 404


def test_a_meeting_cannot_be_scheduled_in_the_past(auth, student, helper,
                                                   assigned_request):
    discussion_id = open_discussion(auth(student), assigned_request).data["data"]["id"]
    when = (timezone.now() - timedelta(hours=1)).isoformat()

    assert auth(helper).post(f"/api/v1/discussions/{discussion_id}/schedule/",
                             {"scheduled_at": when}, format="json").status_code == 400


def test_a_student_only_sees_their_own_discussions(auth, student, other_student,
                                                   assigned_request):
    open_discussion(auth(student), assigned_request)
    assert auth(other_student).get("/api/v1/discussions/").data["data"]["count"] == 0
    assert auth(student).get("/api/v1/discussions/").data["data"]["count"] == 1
