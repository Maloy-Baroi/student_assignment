from datetime import timedelta

import pytest
from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.utils import timezone
from rest_framework.test import APIClient

from apps.accounts.constants import UserRole
from apps.subscriptions import services as subscription_services
from apps.subscriptions.plans import PlanCode

User = get_user_model()
PASSWORD = "Correct-Horse-9182"


@pytest.fixture(autouse=True)
def reset_throttle_counters():
    """Rate limits leak between tests two ways: the cached counters, and the
    THROTTLE_RATES class attribute. Reset both."""
    from rest_framework.throttling import ScopedRateThrottle

    original_rates = ScopedRateThrottle.THROTTLE_RATES
    cache.clear()
    yield
    cache.clear()
    ScopedRateThrottle.THROTTLE_RATES = original_rates


@pytest.fixture
def api():
    return APIClient()


@pytest.fixture
def make_user(db):
    def _make(email: str, role: str = UserRole.STUDENT, **extra):
        return User.objects.create_user(
            email=email, password=PASSWORD, role=role, **extra
        )
    return _make


@pytest.fixture
def student(make_user):
    return make_user("student@example.com", UserRole.STUDENT, full_name="Sam Student")


@pytest.fixture
def other_student(make_user):
    return make_user("other@example.com", UserRole.STUDENT)


@pytest.fixture
def helper(make_user):
    return make_user("helper@example.com", UserRole.HELPER, full_name="Hana Helper")


@pytest.fixture
def other_helper(make_user):
    return make_user("helper2@example.com", UserRole.HELPER)


@pytest.fixture
def admin_user(db):
    return User.objects.create_superuser(email="admin@example.com", password=PASSWORD)


@pytest.fixture
def auth(api):
    def _auth(user):
        client = APIClient()
        response = client.post(
            "/api/v1/auth/login/",
            {"email": user.email, "password": PASSWORD},
            format="json",
        )
        assert response.status_code == 200, response.data
        client.credentials(HTTP_AUTHORIZATION=f"Bearer {response.data['data']['access']}")
        return client
    return _auth


@pytest.fixture
def active_subscription(db):
    def _make(user, plan=PlanCode.YEARLY):
        subscription = subscription_services.create_pending_subscription(user, plan)
        return subscription_services.activate(subscription)
    return _make


@pytest.fixture
def future_deadline():
    return (timezone.now() + timedelta(days=10)).isoformat()


@pytest.fixture
def request_payload(future_deadline):
    return {
        "request_type": "ASSIGNMENT",
        "title": "Understanding regression diagnostics",
        "description": "I need help interpreting residual plots for my stats module.",
        "requirements": "Walk me through what each diagnostic plot is telling me.",
        "deadline": future_deadline,
        "integrity_acknowledged": True,
    }
