from django.shortcuts import get_object_or_404
from rest_framework.permissions import IsAuthenticated
from rest_framework.views import APIView

from apps.common.exceptions import BusinessRuleError
from apps.common.pagination import StandardPagination
from apps.common.responses import success
from apps.meetings import services
from apps.meetings.models import DiscussionRequest, DiscussionStatus
from apps.meetings.serializers import (
    DiscussionCreateSerializer,
    DiscussionScheduleSerializer,
    DiscussionSerializer,
)
from apps.requests.views import get_visible_request, visible_requests


def visible_discussions(user):
    queryset = DiscussionRequest.objects.select_related("request", "student", "helper")
    if user.is_admin_role:
        return queryset
    if user.is_helper:
        return queryset.filter(request__helper=user)
    return queryset.filter(student=user)


class DiscussionListCreateView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        queryset = visible_discussions(request.user)
        status_filter = request.query_params.get("status")
        if status_filter:
            queryset = queryset.filter(status=status_filter)

        paginator = StandardPagination()
        page = paginator.paginate_queryset(queryset, request, view=self)
        return paginator.get_paginated_response(DiscussionSerializer(page, many=True).data)

    def post(self, request):
        if not request.user.is_student:
            raise BusinessRuleError("Only students can request a discussion.")

        serializer = DiscussionCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        # get_visible_request already scopes to the caller's own rows.
        request_obj = get_visible_request(request.user, serializer.validated_data["request"])
        discussion = services.create_discussion_request(
            request_obj=request_obj,
            student=request.user,
            reason=serializer.validated_data["reason"],
        )
        return success(DiscussionSerializer(discussion).data,
                       "Discussion requested.", status=201)


class DiscussionDetailView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, pk):
        discussion = get_object_or_404(visible_discussions(request.user), pk=pk)
        return success(DiscussionSerializer(discussion).data)


class DiscussionScheduleView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        if not request.user.is_helper:
            raise BusinessRuleError("Only the assigned helper can schedule a meeting.")

        discussion = get_object_or_404(visible_discussions(request.user), pk=pk)
        serializer = DiscussionScheduleSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        discussion = services.schedule_discussion(
            discussion=discussion,
            helper=request.user,
            scheduled_at=serializer.validated_data["scheduled_at"],
            duration_minutes=serializer.validated_data.get("duration_minutes"),
        )
        return success(DiscussionSerializer(discussion).data, "Meeting scheduled.")


class DiscussionCompleteView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        if request.user.is_student:
            raise BusinessRuleError("Only a helper or administrator can close a discussion.")
        discussion = get_object_or_404(visible_discussions(request.user), pk=pk)
        discussion = services.close_discussion(discussion, status=DiscussionStatus.COMPLETED)
        return success(DiscussionSerializer(discussion).data, "Discussion closed.")


__all__ = [
    "DiscussionCompleteView",
    "DiscussionDetailView",
    "DiscussionListCreateView",
    "DiscussionScheduleView",
    "visible_discussions",
    "visible_requests",
]
