from datetime import timedelta

import pytest
from django.utils import timezone

from apps.requests import services
from apps.requests.models import Request
from apps.requests.references import generate_reference_number
from apps.subscriptions.plans import PlanCode

pytestmark = pytest.mark.django_db


def create(client, payload):
    return client.post("/api/v1/requests/", payload, format="json")


def test_a_valid_request_is_accepted(auth, student, active_subscription, request_payload):
    active_subscription(student, PlanCode.YEARLY)
    response = create(auth(student), request_payload)

    assert response.status_code == 201
    data = response.data["data"]
    assert data["status"] == "SUBMITTED"
    assert data["reference_number"].startswith(f"ASS-{timezone.now().year}-")


def test_creating_a_request_consumes_one_allowance(auth, student, active_subscription,
                                                   request_payload):
    subscription = active_subscription(student, PlanCode.YEARLY)
    create(auth(student), request_payload)

    subscription.refresh_from_db()
    assert subscription.assignments_used == 1
    assert subscription.assignments_remaining == 23
    assert subscription.projects_used == 0


def test_a_deadline_inside_five_days_is_rejected(auth, student, active_subscription,
                                                 request_payload):
    subscription = active_subscription(student, PlanCode.YEARLY)
    request_payload["deadline"] = (timezone.now() + timedelta(days=4, hours=23)).isoformat()

    response = create(auth(student), request_payload)
    assert response.status_code == 400
    assert "5 days" in response.data["message"]

    subscription.refresh_from_db()
    assert subscription.assignments_used == 0


def test_a_deadline_in_the_past_is_rejected(auth, student, active_subscription,
                                            request_payload):
    active_subscription(student, PlanCode.YEARLY)
    request_payload["deadline"] = (timezone.now() - timedelta(days=1)).isoformat()
    assert create(auth(student), request_payload).status_code == 400


def test_the_deadline_rule_holds_at_the_service_layer(student, active_subscription):
    """Bypassing the serializer must not bypass the rule."""
    from apps.common.exceptions import BusinessRuleError

    active_subscription(student, PlanCode.YEARLY)
    with pytest.raises(BusinessRuleError):
        services.create_request(
            student=student, request_type="ASSIGNMENT", title="t",
            description="d", requirements="r",
            deadline=timezone.now() + timedelta(days=1),
            priority="NORMAL", integrity_acknowledged=True,
        )


def test_the_integrity_acknowledgement_is_required(auth, student, active_subscription,
                                                   request_payload):
    active_subscription(student, PlanCode.YEARLY)
    request_payload["integrity_acknowledged"] = False

    response = create(auth(student), request_payload)
    assert response.status_code == 400
    assert "integrity" in str(response.data["errors"]).lower()


def test_a_request_needs_an_active_subscription(auth, student, request_payload):
    response = create(auth(student), request_payload)
    assert response.status_code == 400
    assert Request.objects.count() == 0


def test_a_client_supplied_reference_number_is_ignored(auth, student, active_subscription,
                                                       request_payload):
    active_subscription(student, PlanCode.YEARLY)
    request_payload["reference_number"] = "ASS-1999-000001"

    response = create(auth(student), request_payload)
    assert response.data["data"]["reference_number"] != "ASS-1999-000001"


def test_reference_numbers_are_sequential_and_typed(db):
    year = timezone.now().year
    assert generate_reference_number("ASSIGNMENT") == f"ASS-{year}-000001"
    assert generate_reference_number("ASSIGNMENT") == f"ASS-{year}-000002"
    assert generate_reference_number("PROJECT") == f"PRJ-{year}-000001"


def test_the_project_allowance_is_counted_separately(auth, student, active_subscription,
                                                     request_payload):
    subscription = active_subscription(student, PlanCode.YEARLY)
    request_payload["request_type"] = "PROJECT"

    response = create(auth(student), request_payload)
    assert response.status_code == 201
    assert response.data["data"]["reference_number"].startswith("PRJ-")

    subscription.refresh_from_db()
    assert subscription.projects_used == 1
    assert subscription.assignments_used == 0


def test_the_second_project_on_a_yearly_plan_is_refused(auth, student, active_subscription,
                                                        request_payload):
    active_subscription(student, PlanCode.YEARLY)
    request_payload["request_type"] = "PROJECT"
    client = auth(student)

    assert create(client, request_payload).status_code == 201
    second = create(client, request_payload)
    assert second.status_code == 400
    assert Request.objects.filter(request_type="PROJECT").count() == 1


def test_the_counter_cannot_be_manipulated_from_the_client(auth, student,
                                                           active_subscription,
                                                           request_payload):
    subscription = active_subscription(student, PlanCode.YEARLY)
    client = auth(student)

    # Attempt to inflate the allowance through every user-writable surface.
    client.patch("/api/v1/profile/",
                 {"assignments_used": 0, "assignment_limit": 999}, format="json")
    request_payload["assignment_limit"] = 999
    request_payload["subscription"] = str(subscription.id)
    create(client, request_payload)

    subscription.refresh_from_db()
    assert subscription.assignment_limit == 24
    assert subscription.assignments_used == 1


def test_a_helper_is_assigned_and_the_status_moves(student, helper, active_subscription,
                                                   request_payload, auth):
    active_subscription(student, PlanCode.YEARLY)
    create(auth(student), request_payload)

    obj = Request.objects.get()
    services.assign_helper(obj, helper)
    obj.refresh_from_db()

    assert obj.helper == helper
    assert obj.status == "ASSIGNED"


def test_a_helper_advances_the_status(student, helper, active_subscription,
                                      request_payload, auth):
    active_subscription(student, PlanCode.YEARLY)
    create(auth(student), request_payload)
    obj = Request.objects.get()
    services.assign_helper(obj, helper)

    response = auth(helper).post(f"/api/v1/requests/{obj.id}/status/",
                                 {"status": "IN_PROGRESS"}, format="json")
    assert response.status_code == 200
    assert response.data["data"]["status"] == "IN_PROGRESS"


def test_a_helper_cannot_skip_the_status_graph(student, helper, active_subscription,
                                               request_payload, auth):
    active_subscription(student, PlanCode.YEARLY)
    create(auth(student), request_payload)
    obj = Request.objects.get()
    services.assign_helper(obj, helper)

    response = auth(helper).post(f"/api/v1/requests/{obj.id}/status/",
                                 {"status": "COMPLETED"}, format="json")
    assert response.status_code == 400


def test_a_student_cannot_change_the_status(student, helper, active_subscription,
                                            request_payload, auth):
    active_subscription(student, PlanCode.YEARLY)
    create(auth(student), request_payload)
    obj = Request.objects.get()
    services.assign_helper(obj, helper)

    response = auth(student).post(f"/api/v1/requests/{obj.id}/status/",
                                  {"status": "COMPLETED"}, format="json")
    assert response.status_code == 400
    obj.refresh_from_db()
    assert obj.status == "ASSIGNED"


def test_cancelling_returns_the_allowance(student, active_subscription, request_payload, auth):
    subscription = active_subscription(student, PlanCode.YEARLY)
    create(auth(student), request_payload)
    obj = Request.objects.get()

    services.cancel_request(obj, refund_entitlement=True)
    subscription.refresh_from_db()

    assert obj.status == "CANCELLED" or Request.objects.get().status == "CANCELLED"
    assert subscription.assignments_used == 0


def test_the_student_dashboard_reports_remaining_entitlement(auth, student,
                                                             active_subscription,
                                                             request_payload):
    active_subscription(student, PlanCode.YEARLY)
    create(auth(student), request_payload)

    response = auth(student).get("/api/v1/dashboard/student/")
    assert response.status_code == 200
    data = response.data["data"]
    assert data["assignments_remaining"] == 23
    assert data["projects_remaining"] == 1
    assert data["active_request_count"] == 1
    assert len(data["recent_requests"]) == 1
