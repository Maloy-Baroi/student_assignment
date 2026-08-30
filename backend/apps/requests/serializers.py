from django.conf import settings
from rest_framework import serializers

from apps.requests.constants import FileCategory, Priority, RequestStatus, RequestType
from apps.requests.models import Request, RequestFile
from apps.requests.services import earliest_allowed_deadline


class PersonSerializer(serializers.Serializer):
    id = serializers.IntegerField()
    display_name = serializers.CharField()
    email = serializers.EmailField()


class RequestFileSerializer(serializers.ModelSerializer):
    uploaded_by_name = serializers.CharField(source="uploaded_by.display_name", read_only=True)
    download_url = serializers.SerializerMethodField()

    class Meta:
        model = RequestFile
        fields = [
            "id", "original_filename", "file_type", "file_size",
            "category", "uploaded_by_name", "download_url", "created_at",
        ]
        read_only_fields = fields

    def get_download_url(self, obj) -> str:
        return f"/api/v1/files/{obj.id}/download/"


class RequestListSerializer(serializers.ModelSerializer):
    helper_name = serializers.CharField(source="helper.display_name", read_only=True, default=None)
    status_display = serializers.CharField(source="get_status_display", read_only=True)

    class Meta:
        model = Request
        fields = [
            "id", "reference_number", "title", "request_type", "deadline",
            "status", "status_display", "priority", "helper_name", "created_at",
        ]
        read_only_fields = fields


class RequestDetailSerializer(serializers.ModelSerializer):
    student = PersonSerializer(read_only=True)
    helper = PersonSerializer(read_only=True)
    files = RequestFileSerializer(many=True, read_only=True)
    status_display = serializers.CharField(source="get_status_display", read_only=True)
    can_request_discussion = serializers.BooleanField(read_only=True)

    class Meta:
        model = Request
        fields = [
            "id", "reference_number", "student", "helper", "request_type",
            "title", "description", "requirements", "deadline", "status",
            "status_display", "priority", "files", "can_request_discussion",
            "integrity_acknowledged", "created_at", "updated_at", "completed_at",
        ]
        read_only_fields = fields


class RequestCreateSerializer(serializers.Serializer):
    request_type = serializers.ChoiceField(choices=RequestType.choices)
    title = serializers.CharField(max_length=200)
    description = serializers.CharField()
    requirements = serializers.CharField()
    deadline = serializers.DateTimeField()
    priority = serializers.ChoiceField(choices=Priority.choices, default=Priority.NORMAL)
    integrity_acknowledged = serializers.BooleanField()

    def validate_deadline(self, value):
        minimum = earliest_allowed_deadline()
        if value < minimum:
            raise serializers.ValidationError(
                f"Deadline must be at least {settings.MIN_DEADLINE_DAYS} days from now "
                f"(no earlier than {minimum.date().isoformat()})."
            )
        return value

    def validate_integrity_acknowledged(self, value: bool) -> bool:
        if not value:
            raise serializers.ValidationError(
                "You must acknowledge the academic integrity statement to continue."
            )
        return value


class StatusUpdateSerializer(serializers.Serializer):
    status = serializers.ChoiceField(choices=RequestStatus.choices)


class FileUploadSerializer(serializers.Serializer):
    file = serializers.FileField()
    category = serializers.ChoiceField(choices=FileCategory.choices, required=False)
