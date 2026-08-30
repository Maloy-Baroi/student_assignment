from typing import Any

from rest_framework.renderers import JSONRenderer

ENVELOPE_KEYS = {"success", "message", "errors"}


def _is_enveloped(data: Any) -> bool:
    return isinstance(data, dict) and "success" in data and ENVELOPE_KEYS & set(data)


class EnvelopeJSONRenderer(JSONRenderer):
    """Guarantees every API response has the same top-level shape.

    {"success": bool, "message": str, "data": ..., "errors": {...}}
    """

    def render(self, data, accepted_media_type=None, renderer_context=None):
        renderer_context = renderer_context or {}
        response = renderer_context.get("response")
        status_code = getattr(response, "status_code", 200)

        if data is None and status_code == 204:
            payload = {"success": True, "message": "", "data": None, "errors": {}}
        elif _is_enveloped(data):
            payload = data
        elif status_code >= 400:
            payload = {
                "success": False,
                "message": "Request failed.",
                "data": None,
                "errors": data if isinstance(data, dict) else {"detail": data},
            }
        else:
            payload = {"success": True, "message": "", "data": data, "errors": {}}

        payload.setdefault("data", None)
        payload.setdefault("errors", {})
        payload.setdefault("message", "")
        return super().render(payload, accepted_media_type, renderer_context)
