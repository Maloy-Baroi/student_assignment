import uuid
from pathlib import Path

from django.conf import settings
from django.db import models
from django.utils import timezone

from apps.accounts.constants import UserRole
from apps.common.models import TimeStampedModel
from apps.requests.constants import FileCategory, Priority, RequestStatus, RequestType


class ReferenceCounter(models.Model):
    """Per prefix, per year sequence used to mint reference numbers."""

    prefix = models.CharField(max_length=8)
    year = models.PositiveIntegerField()
    last_number = models.PositiveIntegerField(default=0)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["prefix", "year"], name="uniq_reference_prefix_year")
        ]
        verbose_name = "reference counter"

    def __str__(self) -> str:
        return f"{self.prefix}-{self.year}: {self.last_number}"


def request_file_path(instance: "RequestFile", filename: str) -> str:
    """Server-generated path. The uploaded filename is never used on disk."""
    extension = Path(filename).suffix.lower()[:10]
    return f"requests/{instance.request_id}/{uuid.uuid4().hex}{extension}"


class Request(TimeStampedModel):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    reference_number = models.CharField(max_length=24, unique=True, editable=False, db_index=True)
    student = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="student_requests",
        limit_choices_to={"role": UserRole.STUDENT},
    )
    helper = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True,
        related_name="helper_requests", limit_choices_to={"role": UserRole.HELPER},
    )
    subscription = models.ForeignKey(
        "subscriptions.Subscription", on_delete=models.PROTECT,
        related_name="requests", null=True, blank=True,
    )
    request_type = models.CharField(max_length=16, choices=RequestType.choices, db_index=True)
    title = models.CharField(max_length=200)
    description = models.TextField()
    requirements = models.TextField(
        help_text="What the student needs help understanding or improving."
    )
    deadline = models.DateTimeField(db_index=True)
    status = models.CharField(
        max_length=24, choices=RequestStatus.choices,
        default=RequestStatus.SUBMITTED, db_index=True,
    )
    priority = models.CharField(max_length=8, choices=Priority.choices, default=Priority.NORMAL)
    integrity_acknowledged = models.BooleanField(default=False)
    integrity_acknowledged_at = models.DateTimeField(null=True, blank=True)
    completed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["student", "status"]),
            models.Index(fields=["helper", "status"]),
            models.Index(fields=["status", "deadline"]),
        ]

    def __str__(self) -> str:
        return f"{self.reference_number} - {self.title}"

    @property
    def is_open(self) -> bool:
        return self.status not in (RequestStatus.COMPLETED, RequestStatus.CANCELLED)

    @property
    def can_request_discussion(self) -> bool:
        return self.helper_id is not None and self.status in (
            RequestStatus.ASSIGNED,
            RequestStatus.IN_PROGRESS,
            RequestStatus.READY_FOR_REVIEW,
        )

    def zoom_password(self) -> str:
        """Exactly {reference_number}_{student_id}, generated server side."""
        return f"{self.reference_number}_{self.student_id}"


class RequestFile(TimeStampedModel):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    request = models.ForeignKey(Request, on_delete=models.CASCADE, related_name="files")
    uploaded_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="uploaded_files"
    )
    file = models.FileField(upload_to=request_file_path, max_length=255)
    original_filename = models.CharField(max_length=255)
    file_type = models.CharField(max_length=16)
    file_size = models.PositiveBigIntegerField()
    category = models.CharField(max_length=24, choices=FileCategory.choices)

    class Meta:
        ordering = ["-created_at"]
        indexes = [models.Index(fields=["request", "category"])]

    def __str__(self) -> str:
        return f"{self.original_filename} ({self.category})"

    def delete(self, *args, **kwargs):
        self.file.delete(save=False)
        return super().delete(*args, **kwargs)


def mark_completed(request_obj: Request) -> None:
    request_obj.completed_at = timezone.now()
