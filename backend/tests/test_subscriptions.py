from datetime import timedelta

import pytest
from django.utils import timezone

from apps.common.exceptions import EntitlementError
from apps.subscriptions import services
from apps.subscriptions.constants import SubscriptionStatus
from apps.subscriptions.plans import PlanCode, get_plan

pytestmark = pytest.mark.django_db


def test_plan_catalogue_matches_the_published_pricing(api):
    response = api.get("/api/v1/plans/")
    assert response.status_code == 200

    plans = {p["code"]: p for p in response.data["data"]}
    assert plans["YEARLY"]["display_price"] == "$999/year"
    assert plans["YEARLY"]["assignment_limit"] == 24
    assert plans["YEARLY"]["project_limit"] == 1

    assert plans["MONTHLY"]["display_price"] == "$199/month"
    assert plans["MONTHLY"]["assignment_limit"] == 5

    assert plans["WORK_BASED"]["display_price"] == "Priced on discussion"
    assert plans["WORK_BASED"]["requires_quote"] is True


def test_new_subscription_starts_inactive(auth, student):
    client = auth(student)
    response = client.post("/api/v1/subscriptions/", {"plan": "MONTHLY"}, format="json")

    assert response.status_code == 201
    assert response.data["data"]["subscription"]["status"] == "PENDING"
    assert response.data["data"]["subscription"]["payment_status"] == "UNPAID"


def test_a_pending_subscription_grants_no_entitlement(student, auth, request_payload):
    services.create_pending_subscription(student, PlanCode.YEARLY)
    response = auth(student).post("/api/v1/requests/", request_payload, format="json")
    assert response.status_code == 400
    assert "subscription" in response.data["message"].lower()


def test_activation_snapshots_the_plan_limits(student, active_subscription):
    subscription = active_subscription(student, PlanCode.YEARLY)
    plan = get_plan(PlanCode.YEARLY)

    assert subscription.status == SubscriptionStatus.ACTIVE
    assert subscription.assignment_limit == plan.assignment_limit == 24
    assert subscription.project_limit == plan.project_limit == 1
    assert subscription.end_date > timezone.now()


def test_expired_subscription_blocks_new_requests(student, active_subscription):
    subscription = active_subscription(student, PlanCode.MONTHLY)
    subscription.end_date = timezone.now() - timedelta(days=1)
    subscription.save(update_fields=["end_date"])

    assert services.get_active_subscription(student) is None
    with pytest.raises(EntitlementError):
        services.check_entitlement(subscription, services.ASSIGNMENT)


def test_yearly_assignment_allowance_runs_out(student, active_subscription):
    subscription = active_subscription(student, PlanCode.YEARLY)
    subscription.assignments_used = 24
    subscription.save(update_fields=["assignments_used"])

    with pytest.raises(EntitlementError):
        services.check_entitlement(subscription, services.ASSIGNMENT)
    # The project allowance is separate on the yearly plan.
    services.check_entitlement(subscription, services.PROJECT)


def test_yearly_project_allowance_runs_out(student, active_subscription):
    subscription = active_subscription(student, PlanCode.YEARLY)
    subscription.projects_used = 1
    subscription.save(update_fields=["projects_used"])

    with pytest.raises(EntitlementError):
        services.check_entitlement(subscription, services.PROJECT)
    services.check_entitlement(subscription, services.ASSIGNMENT)


def test_monthly_plan_is_assignments_or_one_project(student, active_subscription):
    subscription = active_subscription(student, PlanCode.MONTHLY)

    services.consume_entitlement(student, services.PROJECT)
    subscription.refresh_from_db()

    # Having used the project, the monthly plan offers no assignments.
    with pytest.raises(EntitlementError):
        services.check_entitlement(subscription, services.ASSIGNMENT)


def test_work_based_plan_covers_a_single_piece_of_work(student, active_subscription):
    subscription = active_subscription(student, PlanCode.WORK_BASED)

    services.consume_entitlement(student, services.ASSIGNMENT)
    subscription.refresh_from_db()

    assert subscription.assignments_remaining == 0
    with pytest.raises(EntitlementError):
        services.check_entitlement(subscription, services.ASSIGNMENT)
    with pytest.raises(EntitlementError):
        services.check_entitlement(subscription, services.PROJECT)


def test_a_student_only_sees_their_own_subscriptions(auth, student, other_student,
                                                     active_subscription):
    active_subscription(student, PlanCode.MONTHLY)
    active_subscription(other_student, PlanCode.YEARLY)

    response = auth(other_student).get("/api/v1/subscriptions/")
    assert response.status_code == 200
    results = response.data["data"]["results"]
    assert len(results) == 1
    assert results[0]["plan"] == "YEARLY"


def test_current_subscription_endpoint(auth, student, active_subscription):
    active_subscription(student, PlanCode.YEARLY)
    response = auth(student).get("/api/v1/subscriptions/current/")
    assert response.data["data"]["subscription"]["assignments_remaining"] == 24
