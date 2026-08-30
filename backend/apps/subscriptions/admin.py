from django.contrib import admin, messages

from apps.subscriptions import services
from apps.subscriptions.models import Subscription


@admin.register(Subscription)
class SubscriptionAdmin(admin.ModelAdmin):
    list_display = ("id", "user", "plan", "status", "payment_status",
                    "assignments_used", "assignment_limit",
                    "projects_used", "project_limit", "end_date")
    list_filter = ("plan", "status", "payment_status", "created_at")
    search_fields = ("user__email", "user__full_name", "id")
    raw_id_fields = ("user",)
    readonly_fields = ("id", "created_at", "updated_at")
    date_hierarchy = "created_at"
    actions = ["activate_subscriptions"]

    @admin.action(description="Activate selected subscriptions (payment verified off-platform)")
    def activate_subscriptions(self, request, queryset):
        activated = 0
        for subscription in queryset:
            try:
                services.activate(subscription)
                activated += 1
            except Exception as exc:  # noqa: BLE001 - surfaced to the admin user
                self.message_user(request, f"{subscription.id}: {exc}", level=messages.ERROR)
        if activated:
            self.message_user(request, f"Activated {activated} subscription(s).")
