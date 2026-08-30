import logging
import mimetypes

from django.conf import settings
from django.db.models import Q
from django.http import FileResponse
from django.shortcuts import get_object_or_404
from rest_framework.parsers import FormParser, MultiPartParser
from rest_framework.permissions import IsAuthenticated
from rest_framework.views import APIView

from apps.common.exceptions import BusinessRuleError
from apps.common.pagination import StandardPagination
from apps.common.permissions import IsStudent
from apps.common.responses import success
from apps.common.validators import get_extension, validate_upload
from apps.requests import services
from apps.requests.constants import FileCategory, OPEN_STATUSES, RequestStatus
from apps.requests.models import Request, RequestFile
from apps.requests.permissions import can_view_request
from apps.requests.serializers import (
    FileUploadSerializer,
    RequestCreateSerializer,
    RequestDetailSerializer,
    RequestFileSerializer,
    RequestListSerializer,
    StatusUpdateSerializer,
)
from apps.requests.services import earliest_allowed_deadline
from apps.subscriptions import services as subscription_services

logger = logging.getLogger("apps.requests")


def visible_requests(user):
    """The single source of truth for which rows a user may ever see."""
    queryset = Request.objects.select_related("student", "helper")
    if user.is_admin_role:
        return queryset
    if user.is_helper:
        return queryset.filter(helper=user)
    return queryset.filter(student=user)


def get_visible_request(user, pk) -> Request:
    return get_object_or_404(visible_requests(user).prefetch_related("files"), pk=pk)


class RequestListCreateView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        queryset = visible_requests(request.user)

        status_filter = request.query_params.get("status")
        if status_filter == "open":
            queryset = queryset.filter(status__in=OPEN_STATUSES)
        elif status_filter:
            queryset = queryset.filter(status=status_filter)

        type_filter = request.query_params.get("type")
        if type_filter:
            queryset = queryset.filter(request_type=type_filter)

        search = request.query_params.get("search")
        if search:
            queryset = queryset.filter(
                Q(reference_number__icontains=search) | Q(title__icontains=search)
            )

        paginator = StandardPagination()
        page = paginator.paginate_queryset(queryset, request, view=self)
        return paginator.get_paginated_response(RequestListSerializer(page, many=True).data)

    def post(self, request):
        if not request.user.is_student:
            raise BusinessRuleError("Only students can submit requests.")

        serializer = RequestCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        obj = services.create_request(student=request.user, **serializer.validated_data)
        return success(
            RequestDetailSerializer(obj).data,
            f"Request {obj.reference_number} submitted.",
            status=201,
        )


class RequestDetailView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, pk):
        obj = get_visible_request(request.user, pk)
        return success(RequestDetailSerializer(obj).data)


class RequestStatusView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        obj = get_visible_request(request.user, pk)
        if request.user.is_student:
            raise BusinessRuleError("Students cannot change the status of a request.")

        serializer = StatusUpdateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        obj = services.change_status(
            obj, serializer.validated_data["status"], actor=request.user
        )
        return success(RequestDetailSerializer(obj).data, "Status updated.")


class RequestFileView(APIView):
    permission_classes = [IsAuthenticated]
    parser_classes = [MultiPartParser, FormParser]
    throttle_scope = "uploads"

    def get(self, request, pk):
        obj = get_visible_request(request.user, pk)
        return success(RequestFileSerializer(obj.files.all(), many=True).data)

    def post(self, request, pk):
        obj = get_visible_request(request.user, pk)

        serializer = FileUploadSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        upload = serializer.validated_data["file"]

        if obj.files.count() >= settings.MAX_FILES_PER_REQUEST:
            raise BusinessRuleError(
                f"A request can hold at most {settings.MAX_FILES_PER_REQUEST} files."
            )

        category = self._resolve_category(request.user, obj, serializer.validated_data)
        validate_upload(upload)

        record = RequestFile.objects.create(
            request=obj,
            uploaded_by=request.user,
            file=upload,
            original_filename=upload.name[:255],
            file_type=get_extension(upload.name).lstrip("."),
            file_size=upload.size,
            category=category,
        )
        logger.info("File %s attached to request %s", record.id, obj.reference_number)
        return success(RequestFileSerializer(record).data, "File uploaded.", status=201)

    @staticmethod
    def _resolve_category(user, obj, data) -> str:
        if user.is_student:
            if obj.student_id != user.id:
                raise BusinessRuleError("You cannot upload to this request.")
            if not obj.is_open:
                raise BusinessRuleError("This request is closed.")
            return FileCategory.STUDENT_MATERIAL

        requested = data.get("category")
        if requested in (FileCategory.HELPER_MATERIAL, FileCategory.FINAL_MATERIAL):
            return requested
        return FileCategory.HELPER_MATERIAL


class FileDownloadView(APIView):
    """Files are only ever served here, after an object-level permission check."""

    permission_classes = [IsAuthenticated]

    def get(self, request, pk):
        record = get_object_or_404(RequestFile.objects.select_related("request"), pk=pk)
        if not can_view_request(request.user, record.request):
            # 404 rather than 403 so the endpoint does not confirm the id exists.
            from django.http import Http404

            raise Http404

        content_type = (
            mimetypes.guess_type(record.original_filename)[0] or "application/octet-stream"
        )
        response = FileResponse(
            record.file.open("rb"),
            as_attachment=True,
            filename=record.original_filename,
            content_type=content_type,
        )
        response["X-Content-Type-Options"] = "nosniff"
        response["Content-Disposition"] = (
            f'attachment; filename="{record.original_filename}"'
        )
        logger.info("File %s downloaded by user %s", record.id, request.user.id)
        return response


class StudentDashboardView(APIView):
    permission_classes = [IsAuthenticated, IsStudent]

    def get(self, request):
        from apps.subscriptions.serializers import SubscriptionSerializer

        subscription = subscription_services.get_active_subscription(request.user)
        queryset = visible_requests(request.user)
        active = queryset.filter(status__in=OPEN_STATUSES)

        return success({
            "subscription": SubscriptionSerializer(subscription).data if subscription else None,
            "assignments_remaining": subscription.assignments_remaining if subscription else 0,
            "projects_remaining": subscription.projects_remaining if subscription else 0,
            "active_request_count": active.count(),
            "upcoming_deadlines": RequestListSerializer(
                active.order_by("deadline")[:5], many=True
            ).data,
            "recent_requests": RequestListSerializer(queryset[:5], many=True).data,
            "earliest_deadline": earliest_allowed_deadline().isoformat(),
            "integrity_notice": settings.ACADEMIC_INTEGRITY_NOTICE,
        })


class HelperDashboardView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        if not request.user.is_helper:
            raise BusinessRuleError("Only helpers can view this dashboard.")

        queryset = visible_requests(request.user)
        active = queryset.filter(status__in=OPEN_STATUSES)
        needs_action = active.filter(
            status__in=[
                RequestStatus.ASSIGNED,
                RequestStatus.DISCUSSION_REQUESTED,
                RequestStatus.READY_FOR_REVIEW,
            ]
        )

        return success({
            "assigned_count": active.count(),
            "upcoming_deadlines": RequestListSerializer(
                active.order_by("deadline")[:5], many=True
            ).data,
            "requires_action": RequestListSerializer(needs_action[:10], many=True).data,
        })
