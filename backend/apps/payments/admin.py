from django.contrib import admin

from apps.payments.models import Payment


@admin.register(Payment)
class PaymentAdmin(admin.ModelAdmin):
    list_display = ("transaction_id", "user", "subscription", "amount",
                    "currency", "provider", "status", "created_at")
    list_filter = ("status", "provider", "currency", "created_at")
    search_fields = ("transaction_id", "user__email", "id")
    raw_id_fields = ("user", "subscription")
    readonly_fields = ("id", "created_at", "updated_at", "processed_at")
    date_hierarchy = "created_at"

    def has_add_permission(self, request) -> bool:
        # Payments are only ever created by the checkout flow.
        return False
