import logging
from datetime import timezone as dt_timezone

from django.conf import settings
from django.db import transaction
from django.utils import timezone

from apps.common.exceptions import BusinessRuleError
from apps.common.notifications import notify
from apps.meetings.models import DiscussionRequest, DiscussionStatus
from apps.meetings.zoom import ZoomError, get_zoom_client
from apps.requests.constants import RequestStatus
from apps.requests.models import Request

logger = logging.getLogger("apps.meetings")


def build_meeting_password(request_obj: Request) -> str:
    """Exactly {reference_number}_{student_id}. Never supplied by a client."""
    return request_obj.zoom_password()


@transaction.atomic
def create_discussion_request(*, request_obj: Request, student, reason: str) -> DiscussionRequest:
    if request_obj.student_id != student.id:
        raise BusinessRuleError("You can only request a discussion on your own request.")
    if not request_obj.can_request_discussion:
        raise BusinessRuleError(
            "A discussion can be requested once a helper is working on this request."
        )
    if request_obj.discussions.filter(
        status__in=[DiscussionStatus.REQUESTED, DiscussionStatus.SCHEDULED]
    ).exists():
        raise BusinessRuleError("A discussion is already open for this request.")

    discussion = DiscussionRequest.objects.create(
        request=request_obj,
        student=student,
        helper=request_obj.helper,
        reason=reason,
        status=DiscussionStatus.REQUESTED,
    )

    request_obj.status = RequestStatus.DISCUSSION_REQUESTED
    request_obj.save(update_fields=["status", "updated_at"])

    logger.info("Discussion %s requested for %s", discussion.id, request_obj.reference_number)
    return discussion


@transaction.atomic
def schedule_discussion(*, discussion: DiscussionRequest, helper, scheduled_at,
                        duration_minutes: int | None = None) -> DiscussionRequest:
    if discussion.request.helper_id != helper.id:
        raise BusinessRuleError("Only the assigned helper can schedule this discussion.")
    if discussion.status != DiscussionStatus.REQUESTED:
        raise BusinessRuleError(f"This discussion is already {discussion.get_status_display().lower()}.")
    if scheduled_at <= timezone.now():
        raise BusinessRuleError("The meeting time must be in the future.")

    duration = duration_minutes or settings.ZOOM_DEFAULT_DURATION_MINUTES
    password = build_meeting_password(discussion.request)

    client = get_zoom_client()
    try:
        meeting = client.create_meeting(
            topic=f"{discussion.request.reference_number} - {discussion.request.title}",
            start_time=scheduled_at.astimezone(dt_timezone.utc),
            duration_minutes=duration,
            password=password,
        )
    except ZoomError as exc:
        logger.error("Zoom meeting creation failed for discussion %s", discussion.id)
        raise BusinessRuleError(
            "The meeting could not be created with Zoom. Please try again."
        ) from exc

    discussion.status = DiscussionStatus.SCHEDULED
    discussion.scheduled_at = scheduled_at
    discussion.duration_minutes = duration
    discussion.zoom_meeting_id = meeting.meeting_id
    discussion.zoom_join_url = meeting.join_url
    discussion.zoom_password = password
    discussion.save()

    discussion.request.status = RequestStatus.DISCUSSION_SCHEDULED
    discussion.request.save(update_fields=["status", "updated_at"])

    logger.info("Zoom meeting created for discussion %s (meeting id present: %s)",
                discussion.id, bool(meeting.meeting_id))
    notify("discussion_scheduled", discussion.student.email,
           reference=discussion.request.reference_number,
           scheduled_at=scheduled_at.strftime("%Y-%m-%d %H:%M"))
    return discussion


def close_discussion(discussion: DiscussionRequest, *, status: str) -> DiscussionRequest:
    discussion.status = status
    discussion.save(update_fields=["status", "updated_at"])
    return discussion
