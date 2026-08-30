import logging

from django.utils.decorators import method_decorator
from django.views.decorators.csrf import csrf_exempt
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.views import APIView

from apps.common.pagination import StandardPagination
from apps.common.responses import failure, success
from apps.payments.models import Payment
from apps.payments.providers import get_provider
from apps.payments.providers.base import PaymentVerificationError
from apps.payments.serializers import PaymentSerializer
from apps.payments.services import settle_payment

logger = logging.getLogger("apps.payments")


class PaymentListView(APIView):
    """A user only ever sees their own payments."""

    permission_classes = [IsAuthenticated]

    def get(self, request):
        queryset = Payment.objects.filter(user=request.user)
        paginator = StandardPagination()
        page = paginator.paginate_queryset(queryset, request, view=self)
        return paginator.get_paginated_response(PaymentSerializer(page, many=True).data)


@method_decorator(csrf_exempt, name="dispatch")
class PaymentWebhookView(APIView):
    """Server-to-server callback. Authenticated by provider signature only."""

    permission_classes = [AllowAny]
    authentication_classes: list = []

    def post(self, request):
        provider = get_provider()
        try:
            event = provider.parse_webhook(request)
        except PaymentVerificationError as exc:
            logger.warning("Rejected payment webhook: %s", exc)
            return failure("Webhook rejected.", status=400)

        logger.info("Payment webhook accepted for transaction (provider=%s)", provider.code)
        payment = settle_payment(event)
        if payment is None:
            # Acknowledge so the provider stops retrying an unmatched event.
            return success(None, "Event acknowledged.")
        return success({"status": payment.status}, "Event processed.")
