from typing import Any, Mapping, Optional

from rest_framework import status as http_status
from rest_framework.response import Response


def success(
    data: Any = None,
    message: str = "",
    status: int = http_status.HTTP_200_OK,
) -> Response:
    return Response(
        {"success": True, "message": message, "data": data, "errors": {}},
        status=status,
    )


def failure(
    message: str,
    errors: Optional[Mapping[str, Any]] = None,
    status: int = http_status.HTTP_400_BAD_REQUEST,
) -> Response:
    return Response(
        {"success": False, "message": message, "data": None, "errors": dict(errors or {})},
        status=status,
    )
