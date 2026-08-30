from rest_framework import serializers

from apps.payments.models import Payment


class PaymentSerializer(serializers.ModelSerializer):
    class Meta:
        model = Payment
        fields = [
            "id", "subscription", "amount", "currency", "provider",
            "transaction_id", "status", "created_at", "processed_at",
        ]
        read_only_fields = fields
