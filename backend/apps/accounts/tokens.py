"""Token issuing helpers.

Web clients receive the refresh token as an HTTP-only cookie so JavaScript
never sees it. Mobile clients ask for it in the body and store it in
Expo SecureStore.
"""
from django.conf import settings
from rest_framework_simplejwt.tokens import RefreshToken

MOBILE_CLIENT_HEADER = "HTTP_X_CLIENT_TYPE"
BODY_TOKEN_CLIENTS = {"mobile", "server"}


def wants_refresh_in_body(request) -> bool:
    return (request.META.get(MOBILE_CLIENT_HEADER) or "").lower() in BODY_TOKEN_CLIENTS


def issue_tokens(user) -> tuple[str, str]:
    refresh = RefreshToken.for_user(user)
    refresh["role"] = user.role
    return str(refresh.access_token), str(refresh)


def set_refresh_cookie(response, refresh_token: str):
    response.set_cookie(
        settings.REFRESH_COOKIE_NAME,
        refresh_token,
        max_age=int(settings.SIMPLE_JWT["REFRESH_TOKEN_LIFETIME"].total_seconds()),
        httponly=True,
        secure=settings.REFRESH_COOKIE_SECURE,
        samesite=settings.REFRESH_COOKIE_SAMESITE,
        path=settings.REFRESH_COOKIE_PATH,
        domain=settings.REFRESH_COOKIE_DOMAIN,
    )
    return response


def clear_refresh_cookie(response):
    response.delete_cookie(
        settings.REFRESH_COOKIE_NAME,
        path=settings.REFRESH_COOKIE_PATH,
        domain=settings.REFRESH_COOKIE_DOMAIN,
    )
    return response


def read_refresh_token(request) -> str | None:
    return request.data.get("refresh") or request.COOKIES.get(settings.REFRESH_COOKIE_NAME)
