from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.views import APIView

from apps.common.pagination import StandardPagination
from apps.common.permissions import IsStudent
from apps.common.responses import success
from apps.payments.services import start_checkout
from apps.subscriptions import services
from apps.subscriptions.models import Subscription
from apps.subscriptions.plans import all_plans
from apps.subscriptions.serializers import (
    PlanSerializer,
    SubscriptionCreateSerializer,
    SubscriptionSerializer,
)


class PlanListView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        return success([PlanSerializer.from_definition(p) for p in all_plans()])


class SubscriptionListCreateView(APIView):
    permission_classes = [IsAuthenticated, IsStudent]

    def get(self, request):
        queryset = Subscription.objects.filter(user=request.user)
        paginator = StandardPagination()
        page = paginator.paginate_queryset(queryset, request, view=self)
        return paginator.get_paginated_response(SubscriptionSerializer(page, many=True).data)

    def post(self, request):
        serializer = SubscriptionCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        subscription = services.create_pending_subscription(
            request.user, serializer.validated_data["plan"]
        )
        checkout = start_checkout(subscription)

        return success(
            {
                "subscription": SubscriptionSerializer(subscription).data,
                "checkout": checkout,
            },
            "Subscription created. Complete payment to activate it.",
            status=201,
        )


class CurrentSubscriptionView(APIView):
    permission_classes = [IsAuthenticated, IsStudent]

    def get(self, request):
        subscription = services.get_active_subscription(request.user)
        data = SubscriptionSerializer(subscription).data if subscription else None
        return success({"subscription": data})
