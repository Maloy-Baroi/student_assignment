from django.contrib import admin

from apps.meetings.models import DiscussionRequest


@admin.register(DiscussionRequest)
class DiscussionRequestAdmin(admin.ModelAdmin):
    list_display = ("request", "student", "helper", "status", "scheduled_at",
                    "zoom_meeting_id", "created_at")
    list_filter = ("status", "created_at", "scheduled_at")
    search_fields = ("request__reference_number", "student__email", "helper__email",
                     "zoom_meeting_id")
    raw_id_fields = ("request", "student", "helper")
    readonly_fields = ("id", "zoom_meeting_id", "zoom_join_url", "zoom_password",
                       "created_at", "updated_at")
    date_hierarchy = "created_at"

    def has_add_permission(self, request) -> bool:
        return False
