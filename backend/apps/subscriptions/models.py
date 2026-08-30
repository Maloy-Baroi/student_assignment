import uuid

from django.conf import settings
from django.db import models
from django.utils import timezone

from apps.common.models import TimeStampedModel
from apps.subscriptions.constants import PaymentStatus, SubscriptionStatus
from apps.subscriptions.plans import PlanCode, get_plan


class Subscription(TimeStampedModel):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="subscriptions"
    )
    plan = models.CharField(max_length=16, choices=PlanCode.CHOICES)
    status = models.CharField(
        max_length=16, choices=SubscriptionStatus.choices,
        default=SubscriptionStatus.PENDING, db_index=True,
    )
    start_date = models.DateTimeField(null=True, blank=True)
    end_date = models.DateTimeField(null=True, blank=True)

    # Snapshot of the plan catalogue at purchase time.
    assignment_limit = models.PositiveIntegerField(default=0)
    assignments_used = models.PositiveIntegerField(default=0)
    project_limit = models.PositiveIntegerField(default=0)
    projects_used = models.PositiveIntegerField(default=0)

    payment_status = models.CharField(
        max_length=16, choices=PaymentStatus.choices, default=PaymentStatus.UNPAID
    )
    quoted_amount = models.DecimalField(
        max_digits=10, decimal_places=2, null=True, blank=True,
        help_text="Agreed price for work-based plans.",
    )

    class Meta:
        ordering = ["-created_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["user"],
                condition=models.Q(status="ACTIVE"),
                name="uniq_active_subscription_per_user",
            ),
            models.CheckConstraint(
                check=models.Q(assignments_used__lte=models.F("assignment_limit")),
                name="assignments_used_within_limit",
            ),
            models.CheckConstraint(
                check=models.Q(projects_used__lte=models.F("project_limit")),
                name="projects_used_within_limit",
            ),
        ]
        indexes = [models.Index(fields=["user", "status"])]

    def __str__(self) -> str:
        return f"{self.user.email} - {self.plan} ({self.status})"

    @property
    def definition(self):
        return get_plan(self.plan)

    @property
    def is_currently_active(self) -> bool:
        if self.status != SubscriptionStatus.ACTIVE:
            return False
        now = timezone.now()
        if self.start_date and self.start_date > now:
            return False
        if self.end_date and self.end_date < now:
            return False
        return True

    @property
    def assignments_remaining(self) -> int:
        return max(self.assignment_limit - self.assignments_used, 0)

    @property
    def projects_remaining(self) -> int:
        return max(self.project_limit - self.projects_used, 0)
