from rest_framework import serializers

from apps.subscriptions.models import Subscription
from apps.subscriptions.plans import PlanCode, PlanDefinition


class PlanSerializer(serializers.Serializer):
    code = serializers.CharField()
    name = serializers.CharField()
    price = serializers.DecimalField(max_digits=10, decimal_places=2, allow_null=True)
    display_price = serializers.CharField()
    currency = serializers.CharField()
    billing_period = serializers.CharField()
    assignment_limit = serializers.IntegerField()
    project_limit = serializers.IntegerField()
    exclusive = serializers.BooleanField()
    requires_quote = serializers.BooleanField()
    summary = serializers.CharField()
    benefits = serializers.ListField(child=serializers.CharField())

    @classmethod
    def from_definition(cls, definition: PlanDefinition) -> dict:
        return cls({
            **definition.__dict__,
            "display_price": definition.display_price,
            "benefits": list(definition.benefits),
        }).data


class SubscriptionSerializer(serializers.ModelSerializer):
    plan_name = serializers.CharField(source="definition.name", read_only=True)
    assignments_remaining = serializers.IntegerField(read_only=True)
    projects_remaining = serializers.IntegerField(read_only=True)
    is_currently_active = serializers.BooleanField(read_only=True)

    class Meta:
        model = Subscription
        fields = [
            "id", "plan", "plan_name", "status", "start_date", "end_date",
            "assignment_limit", "assignments_used", "assignments_remaining",
            "project_limit", "projects_used", "projects_remaining",
            "payment_status", "quoted_amount", "is_currently_active",
            "created_at", "updated_at",
        ]
        read_only_fields = fields


class SubscriptionCreateSerializer(serializers.Serializer):
    plan = serializers.ChoiceField(choices=[code for code, _ in PlanCode.CHOICES])
