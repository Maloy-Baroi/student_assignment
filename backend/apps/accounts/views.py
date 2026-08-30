import logging

from django.conf import settings
from django.contrib.auth import get_user_model
from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.views import APIView
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.tokens import RefreshToken

from apps.accounts import tokens as token_utils
from apps.accounts.serializers import (
    ChangePasswordSerializer,
    LoginSerializer,
    ProfileUpdateSerializer,
    RegisterSerializer,
    UserSerializer,
)
from apps.common.responses import failure, success

logger = logging.getLogger("apps.accounts")


def _auth_payload(request, user) -> tuple[dict, str]:
    access, refresh = token_utils.issue_tokens(user)
    body = {"access": access, "user": UserSerializer(user).data}
    if token_utils.wants_refresh_in_body(request):
        body["refresh"] = refresh
    return body, refresh


class RegisterView(APIView):
    permission_classes = [AllowAny]
    throttle_scope = "register"

    def post(self, request):
        serializer = RegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        logger.info("Account registered id=%s", user.id)

        body, refresh = _auth_payload(request, user)
        response = success(body, "Account created.", status.HTTP_201_CREATED)
        return token_utils.set_refresh_cookie(response, refresh)


class LoginView(APIView):
    permission_classes = [AllowAny]
    throttle_scope = "login"

    def post(self, request):
        serializer = LoginSerializer(data=request.data, context={"request": request})
        if not serializer.is_valid():
            logger.warning(
                "Authentication failure for submitted email (ip=%s)",
                request.META.get("REMOTE_ADDR"),
            )
            return failure("Invalid email or password.", serializer.errors, status.HTTP_401_UNAUTHORIZED)

        user = serializer.validated_data["user"]
        body, refresh = _auth_payload(request, user)
        response = success(body, "Signed in.")
        return token_utils.set_refresh_cookie(response, refresh)


class RefreshView(APIView):
    permission_classes = [AllowAny]
    throttle_scope = "token_refresh"

    def post(self, request):
        raw = token_utils.read_refresh_token(request)
        if not raw:
            return failure("No refresh token supplied.", status=status.HTTP_401_UNAUTHORIZED)

        User = get_user_model()
        try:
            presented = RefreshToken(raw)
            user = User.objects.get(pk=presented.payload.get("user_id"), is_active=True)
            # Rotation: the presented token is retired before a replacement is issued.
            presented.blacklist()
            new_access, new_refresh = token_utils.issue_tokens(user)
        except (TokenError, User.DoesNotExist, KeyError) as exc:
            logger.warning("Refresh rejected: %s", type(exc).__name__)
            response = failure("Session expired. Please sign in again.",
                               status=status.HTTP_401_UNAUTHORIZED)
            return token_utils.clear_refresh_cookie(response)

        body = {"access": new_access}
        if token_utils.wants_refresh_in_body(request):
            body["refresh"] = new_refresh
        response = success(body, "Session refreshed.")
        return token_utils.set_refresh_cookie(response, new_refresh)


class LogoutView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        raw = token_utils.read_refresh_token(request)
        if raw:
            try:
                RefreshToken(raw).blacklist()
            except TokenError:
                pass
        response = success(None, "Signed out.")
        return token_utils.clear_refresh_cookie(response)


class ProfileView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        return success(UserSerializer(request.user).data)

    def patch(self, request):
        serializer = ProfileUpdateSerializer(request.user, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return success(UserSerializer(request.user).data, "Profile updated.")


class ChangePasswordView(APIView):
    permission_classes = [IsAuthenticated]
    throttle_scope = "login"

    def post(self, request):
        serializer = ChangePasswordSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)
        user = request.user
        user.set_password(serializer.validated_data["new_password"])
        user.save(update_fields=["password", "updated_at"])
        logger.info("Password changed for user id=%s", user.id)
        return success(None, "Password changed. Please sign in again.")


class IntegrityNoticeView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        return success({"notice": settings.ACADEMIC_INTEGRITY_NOTICE})
