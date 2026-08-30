from django.db import models


class RequestType(models.TextChoices):
    ASSIGNMENT = "ASSIGNMENT", "Assignment"
    PROJECT = "PROJECT", "Project / dissertation"


REFERENCE_PREFIX = {
    RequestType.ASSIGNMENT: "ASS",
    RequestType.PROJECT: "PRJ",
}


class RequestStatus(models.TextChoices):
    SUBMITTED = "SUBMITTED", "Submitted"
    UNDER_REVIEW = "UNDER_REVIEW", "Under review"
    ASSIGNED = "ASSIGNED", "Assigned"
    IN_PROGRESS = "IN_PROGRESS", "In progress"
    DISCUSSION_REQUESTED = "DISCUSSION_REQUESTED", "Discussion requested"
    DISCUSSION_SCHEDULED = "DISCUSSION_SCHEDULED", "Discussion scheduled"
    READY_FOR_REVIEW = "READY_FOR_REVIEW", "Ready for review"
    COMPLETED = "COMPLETED", "Completed"
    CANCELLED = "CANCELLED", "Cancelled"


OPEN_STATUSES = [
    RequestStatus.SUBMITTED,
    RequestStatus.UNDER_REVIEW,
    RequestStatus.ASSIGNED,
    RequestStatus.IN_PROGRESS,
    RequestStatus.DISCUSSION_REQUESTED,
    RequestStatus.DISCUSSION_SCHEDULED,
    RequestStatus.READY_FOR_REVIEW,
]

# Transitions a helper is allowed to drive from the API.
HELPER_TRANSITIONS: dict[str, list[str]] = {
    RequestStatus.ASSIGNED: [RequestStatus.IN_PROGRESS],
    RequestStatus.IN_PROGRESS: [RequestStatus.READY_FOR_REVIEW],
    RequestStatus.DISCUSSION_REQUESTED: [
        RequestStatus.IN_PROGRESS, RequestStatus.READY_FOR_REVIEW,
    ],
    RequestStatus.DISCUSSION_SCHEDULED: [
        RequestStatus.IN_PROGRESS, RequestStatus.READY_FOR_REVIEW,
    ],
    RequestStatus.READY_FOR_REVIEW: [RequestStatus.IN_PROGRESS, RequestStatus.COMPLETED],
}


class Priority(models.TextChoices):
    LOW = "LOW", "Low"
    NORMAL = "NORMAL", "Normal"
    HIGH = "HIGH", "High"


class FileCategory(models.TextChoices):
    STUDENT_MATERIAL = "STUDENT_MATERIAL", "Student material"
    HELPER_MATERIAL = "HELPER_MATERIAL", "Helper material"
    FINAL_MATERIAL = "FINAL_MATERIAL", "Final material"
