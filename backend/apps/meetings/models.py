import uuid

from django.conf import settings
from django.db import models

from apps.common.models import TimeStampedModel


class DiscussionStatus(models.TextChoices):
    REQUESTED = "REQUESTED", "Requested"
    SCHEDULED = "SCHEDULED", "Scheduled"
    COMPLETED = "COMPLETED", "Completed"
    CANCELLED = "CANCELLED", "Cancelled"


class DiscussionRequest(TimeStampedModel):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    request = models.ForeignKey(
        "student_requests.Request", on_delete=models.CASCADE, related_name="discussions"
    )
    student = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="discussion_requests"
    )
    helper = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True,
        related_name="discussion_assignments",
    )
    reason = models.TextField()
    status = models.CharField(
        max_length=16, choices=DiscussionStatus.choices,
        default=DiscussionStatus.REQUESTED, db_index=True,
    )
    scheduled_at = models.DateTimeField(null=True, blank=True)
    duration_minutes = models.PositiveIntegerField(default=30)

    zoom_meeting_id = models.CharField(max_length=64, blank=True)
    zoom_join_url = models.URLField(max_length=500, blank=True)
    zoom_password = models.CharField(max_length=64, blank=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["request", "status"]),
            models.Index(fields=["helper", "status"]),
        ]

    def __str__(self) -> str:
        return f"Discussion for {self.request.reference_number} ({self.status})"
