import logging
from typing import Any

from django.core.exceptions import PermissionDenied, ValidationError as DjangoValidationError
from django.http import Http404
from rest_framework import status as http_status
from rest_framework.exceptions import APIException, ValidationError
from rest_framework.response import Response
from rest_framework.views import exception_handler as drf_exception_handler

logger = logging.getLogger("apps.common")


class BusinessRuleError(APIException):
    """Raised when a domain rule blocks an otherwise well-formed request."""

    status_code = http_status.HTTP_400_BAD_REQUEST
    default_detail = "This action is not allowed."
    default_code = "business_rule"


class EntitlementError(BusinessRuleError):
    default_detail = "Your subscription does not allow this request."
    default_code = "entitlement"


def _first_message(detail: Any, fallback: str) -> str:
    if isinstance(detail, str):
        return detail
    if isinstance(detail, list) and detail:
        return _first_message(detail[0], fallback)
    if isinstance(detail, dict):
        for key, value in detail.items():
            message = _first_message(value, fallback)
            if key in ("detail", "non_field_errors", "__all__"):
                return message
            return f"{key}: {message}"
    return fallback


def api_exception_handler(exc, context):
    if isinstance(exc, DjangoValidationError):
        exc = ValidationError(detail=getattr(exc, "message_dict", exc.messages))
    if isinstance(exc, Http404):
        exc = APIException(detail="Not found.")
        exc.status_code = http_status.HTTP_404_NOT_FOUND
    if isinstance(exc, PermissionDenied):
        exc = APIException(detail="You do not have permission to perform this action.")
        exc.status_code = http_status.HTTP_403_FORBIDDEN

    response = drf_exception_handler(exc, context)

    if response is None:
        # Unhandled: log server side, reveal nothing client side.
        logger.exception("Unhandled exception in %s", context.get("view"))
        return Response(
            {
                "success": False,
                "message": "An unexpected error occurred.",
                "data": None,
                "errors": {},
            },
            status=http_status.HTTP_500_INTERNAL_SERVER_ERROR,
        )

    detail = response.data
    errors = detail if isinstance(detail, dict) else {"detail": detail}
    message = _first_message(detail, "Request failed.")

    response.data = {
        "success": False,
        "message": message,
        "data": None,
        "errors": errors,
    }
    return response
