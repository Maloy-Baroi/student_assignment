import pytest

from tests.conftest import PASSWORD

pytestmark = pytest.mark.django_db


def test_registration_creates_a_student(api):
    response = api.post("/api/v1/auth/register/", {
        "email": "New.Person@Example.com",
        "password": "Correct-Horse-9182",
        "password_confirm": "Correct-Horse-9182",
        "full_name": "New Person",
    }, format="json")

    assert response.status_code == 201
    assert response.data["success"] is True
    assert response.data["data"]["user"]["email"] == "new.person@example.com"
    assert response.data["data"]["user"]["role"] == "STUDENT"
    assert "access" in response.data["data"]


def test_registration_rejects_mismatched_passwords(api):
    response = api.post("/api/v1/auth/register/", {
        "email": "a@example.com",
        "password": "Correct-Horse-9182",
        "password_confirm": "Something-Else-1234",
    }, format="json")
    assert response.status_code == 400
    assert "password_confirm" in response.data["errors"]


def test_registration_rejects_weak_password(api):
    response = api.post("/api/v1/auth/register/", {
        "email": "a@example.com",
        "password": "password",
        "password_confirm": "password",
    }, format="json")
    assert response.status_code == 400


def test_email_must_be_unique(api, student):
    response = api.post("/api/v1/auth/register/", {
        "email": student.email,
        "password": "Correct-Horse-9182",
        "password_confirm": "Correct-Horse-9182",
    }, format="json")
    assert response.status_code == 400
    assert "email" in response.data["errors"]


def test_login_returns_access_token_and_sets_refresh_cookie(api, student):
    response = api.post("/api/v1/auth/login/",
                        {"email": student.email, "password": PASSWORD}, format="json")
    assert response.status_code == 200
    assert response.data["data"]["access"]
    assert "sa_refresh" in response.cookies
    assert response.cookies["sa_refresh"]["httponly"] is True
    # The refresh token is not handed to browser JavaScript.
    assert "refresh" not in response.data["data"]


def test_mobile_client_receives_refresh_in_body(api, student):
    response = api.post("/api/v1/auth/login/",
                        {"email": student.email, "password": PASSWORD},
                        format="json", HTTP_X_CLIENT_TYPE="mobile")
    assert response.status_code == 200
    assert response.data["data"]["refresh"]


def test_invalid_credentials_are_rejected(api, student):
    response = api.post("/api/v1/auth/login/",
                        {"email": student.email, "password": "wrong-password"}, format="json")
    assert response.status_code == 401
    assert response.data["success"] is False


def test_unknown_email_gives_the_same_answer_as_a_wrong_password(api, student):
    unknown = api.post("/api/v1/auth/login/",
                       {"email": "nobody@example.com", "password": PASSWORD}, format="json")
    wrong = api.post("/api/v1/auth/login/",
                     {"email": student.email, "password": "wrong-password"}, format="json")
    assert unknown.status_code == wrong.status_code == 401
    assert unknown.data["message"] == wrong.data["message"]


def test_protected_endpoint_requires_authentication(api):
    assert api.get("/api/v1/requests/").status_code == 401


def test_refresh_rotates_the_token(api, student):
    login = api.post("/api/v1/auth/login/",
                     {"email": student.email, "password": PASSWORD},
                     format="json", HTTP_X_CLIENT_TYPE="mobile")
    original = login.data["data"]["refresh"]

    first = api.post("/api/v1/auth/refresh/", {"refresh": original},
                     format="json", HTTP_X_CLIENT_TYPE="mobile")
    assert first.status_code == 200
    assert first.data["data"]["refresh"] != original

    # The retired token cannot be replayed.
    replay = api.post("/api/v1/auth/refresh/", {"refresh": original}, format="json")
    assert replay.status_code == 401


def test_profile_read_and_update(auth, student):
    client = auth(student)
    assert client.get("/api/v1/profile/").status_code == 200

    response = client.patch("/api/v1/profile/", {"full_name": "Updated Name"}, format="json")
    assert response.status_code == 200
    assert response.data["data"]["full_name"] == "Updated Name"


def test_role_is_not_settable_through_the_profile(auth, student):
    client = auth(student)
    client.patch("/api/v1/profile/", {"role": "ADMIN"}, format="json")
    student.refresh_from_db()
    assert student.role == "STUDENT"


def test_logout_blacklists_the_refresh_token(api, auth, student):
    login = api.post("/api/v1/auth/login/",
                     {"email": student.email, "password": PASSWORD},
                     format="json", HTTP_X_CLIENT_TYPE="mobile")
    refresh = login.data["data"]["refresh"]

    client = auth(student)
    assert client.post("/api/v1/auth/logout/", {"refresh": refresh}, format="json").status_code == 200
    assert api.post("/api/v1/auth/refresh/", {"refresh": refresh}, format="json").status_code == 401


def test_login_is_rate_limited(api, student, settings, monkeypatch):
    """Login throttling is on; repeated attempts stop being answered."""
    from rest_framework.throttling import ScopedRateThrottle

    # monkeypatch, not plain assignment: THROTTLE_RATES is a class attribute and
    # a bare assignment would leak a 3/min login limit into every later test.
    rates = {**settings.REST_FRAMEWORK["DEFAULT_THROTTLE_RATES"], "login": "3/min"}
    monkeypatch.setattr(ScopedRateThrottle, "THROTTLE_RATES", rates)

    statuses = [
        api.post("/api/v1/auth/login/",
                 {"email": student.email, "password": "wrong-password"},
                 format="json").status_code
        for _ in range(5)
    ]
    assert 429 in statuses
