"""Zoom Server-to-Server OAuth client.

Credentials come from the environment only. Nothing here is ever serialised to
a client; the frontend receives the join URL, meeting id and password, never
the API secret.
"""
import logging
import uuid
from dataclasses import dataclass
from datetime import datetime

import requests
from django.conf import settings

logger = logging.getLogger("apps.meetings")

TOKEN_URL = "https://zoom.us/oauth/token"
MEETINGS_URL = "https://api.zoom.us/v2/users/me/meetings"
TIMEOUT_SECONDS = 15


class ZoomError(Exception):
    """Zoom rejected the request or was unreachable."""


@dataclass(frozen=True)
class ZoomMeeting:
    meeting_id: str
    join_url: str
    password: str
    start_time: datetime
    duration_minutes: int


class ZoomClient:
    def _access_token(self) -> str:
        response = requests.post(
            TOKEN_URL,
            params={
                "grant_type": "account_credentials",
                "account_id": settings.ZOOM_ACCOUNT_ID,
            },
            auth=(settings.ZOOM_CLIENT_ID, settings.ZOOM_CLIENT_SECRET),
            timeout=TIMEOUT_SECONDS,
        )
        if response.status_code != 200:
            logger.error("Zoom token request failed with status %s", response.status_code)
            raise ZoomError("Could not authenticate with Zoom.")
        return response.json()["access_token"]

    def create_meeting(self, *, topic: str, start_time: datetime,
                       duration_minutes: int, password: str) -> ZoomMeeting:
        token = self._access_token()
        payload = {
            "topic": topic[:200],
            "type": 2,  # scheduled meeting
            "start_time": start_time.strftime("%Y-%m-%dT%H:%M:%SZ"),
            "duration": duration_minutes,
            "timezone": "UTC",
            "password": password,
            "settings": {
                "join_before_host": False,
                "waiting_room": True,
                "mute_upon_entry": True,
                "auto_recording": "none",
            },
        }
        response = requests.post(
            MEETINGS_URL,
            json=payload,
            headers={"Authorization": f"Bearer {token}"},
            timeout=TIMEOUT_SECONDS,
        )
        if response.status_code not in (200, 201):
            logger.error("Zoom meeting creation failed with status %s: %s",
                         response.status_code, response.text[:300])
            raise ZoomError("Zoom rejected the meeting request.")

        body = response.json()
        return ZoomMeeting(
            meeting_id=str(body.get("id", "")),
            join_url=body.get("join_url", ""),
            password=body.get("password", password),
            start_time=start_time,
            duration_minutes=duration_minutes,
        )


class MockZoomClient:
    """Used when ZOOM_ENABLED is false so the flow works without credentials."""

    def create_meeting(self, *, topic: str, start_time: datetime,
                       duration_minutes: int, password: str) -> ZoomMeeting:
        meeting_id = str(uuid.uuid4().int)[:11]
        logger.info("Mock Zoom meeting created (id=%s)", meeting_id)
        return ZoomMeeting(
            meeting_id=meeting_id,
            join_url=f"https://zoom.us/j/{meeting_id}",
            password=password,
            start_time=start_time,
            duration_minutes=duration_minutes,
        )


def get_zoom_client():
    return ZoomClient() if settings.ZOOM_ENABLED else MockZoomClient()
