from rest_framework import serializers

from apps.meetings.models import DiscussionRequest


class DiscussionSerializer(serializers.ModelSerializer):
    reference_number = serializers.CharField(source="request.reference_number", read_only=True)
    request_title = serializers.CharField(source="request.title", read_only=True)
    student_name = serializers.CharField(source="student.display_name", read_only=True)
    helper_name = serializers.CharField(source="helper.display_name", read_only=True, default=None)
    status_display = serializers.CharField(source="get_status_display", read_only=True)

    class Meta:
        model = DiscussionRequest
        fields = [
            "id", "request", "reference_number", "request_title",
            "student_name", "helper_name", "reason", "status", "status_display",
            "scheduled_at", "duration_minutes",
            "zoom_meeting_id", "zoom_join_url", "zoom_password",
            "created_at", "updated_at",
        ]
        read_only_fields = fields


class DiscussionCreateSerializer(serializers.Serializer):
    request = serializers.UUIDField()
    reason = serializers.CharField(max_length=2000)


class DiscussionScheduleSerializer(serializers.Serializer):
    scheduled_at = serializers.DateTimeField()
    duration_minutes = serializers.IntegerField(min_value=15, max_value=240, required=False)
