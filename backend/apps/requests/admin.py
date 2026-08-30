from django import forms
from django.contrib import admin, messages
from django.utils.html import format_html

from apps.accounts.constants import UserRole
from apps.accounts.models import User
from apps.requests import services
from apps.requests.models import ReferenceCounter, Request, RequestFile


class RequestFileInline(admin.TabularInline):
    model = RequestFile
    extra = 0
    fields = ("original_filename", "category", "file_type", "file_size",
              "uploaded_by", "download_link", "created_at")
    readonly_fields = ("original_filename", "file_type", "file_size",
                       "uploaded_by", "download_link", "created_at")
    can_delete = True

    @admin.display(description="Download")
    def download_link(self, obj):
        if not obj.pk:
            return "-"
        return format_html('<a href="/api/v1/files/{}/download/">Download</a>', obj.pk)

    def has_add_permission(self, request, obj=None) -> bool:
        return False


class RequestAdminForm(forms.ModelForm):
    """Administrators may set any deadline, including inside the 5-day window."""

    class Meta:
        model = Request
        fields = "__all__"

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        if "helper" in self.fields:
            self.fields["helper"].queryset = User.objects.filter(
                role=UserRole.HELPER, is_active=True
            )
        if "deadline" in self.fields:
            self.fields["deadline"].help_text = (
                "The 5-day minimum applies to student submissions only. "
                "Administrators can override it here."
            )


@admin.register(Request)
class RequestAdmin(admin.ModelAdmin):
    form = RequestAdminForm
    inlines = [RequestFileInline]

    list_display = ("reference_number", "title", "request_type", "student",
                    "helper", "status", "priority", "deadline", "created_at")
    list_filter = ("status", "request_type", "priority", "created_at", "deadline")
    search_fields = ("reference_number", "title", "student__email", "helper__email")
    list_select_related = ("student", "helper")
    raw_id_fields = ("student", "subscription")
    date_hierarchy = "created_at"
    readonly_fields = ("id", "reference_number", "integrity_acknowledged",
                       "integrity_acknowledged_at", "created_at", "updated_at",
                       "completed_at", "zoom_password_preview")
    actions = ["mark_under_review", "cancel_and_refund"]

    fieldsets = (
        ("Reference", {"fields": ("id", "reference_number", "zoom_password_preview")}),
        ("People", {"fields": ("student", "helper", "subscription")}),
        ("Work", {"fields": ("request_type", "title", "description", "requirements",
                             "deadline", "priority", "status")}),
        ("Academic integrity", {"fields": ("integrity_acknowledged",
                                           "integrity_acknowledged_at")}),
        ("Timestamps", {"fields": ("created_at", "updated_at", "completed_at")}),
    )

    @admin.display(description="Meeting password")
    def zoom_password_preview(self, obj):
        return obj.zoom_password() if obj.pk else "-"

    def save_model(self, request, obj, form, change):
        helper_changed = "helper" in form.changed_data
        super().save_model(request, obj, form, change)
        if helper_changed:
            services.assign_helper(obj, obj.helper)

    @admin.action(description="Move to under review")
    def mark_under_review(self, request, queryset):
        for obj in queryset:
            services.change_status(obj, "UNDER_REVIEW", actor=request.user)
        self.message_user(request, f"Updated {queryset.count()} request(s).")

    @admin.action(description="Cancel and return the allowance")
    def cancel_and_refund(self, request, queryset):
        for obj in queryset:
            try:
                services.cancel_request(obj, refund_entitlement=True)
            except Exception as exc:  # noqa: BLE001
                self.message_user(request, f"{obj.reference_number}: {exc}",
                                  level=messages.ERROR)
        self.message_user(request, "Cancellation complete.")


@admin.register(RequestFile)
class RequestFileAdmin(admin.ModelAdmin):
    list_display = ("original_filename", "request", "category", "uploaded_by",
                    "file_size", "created_at")
    list_filter = ("category", "file_type", "created_at")
    search_fields = ("original_filename", "request__reference_number")
    raw_id_fields = ("request", "uploaded_by")
    readonly_fields = ("id", "file_size", "file_type", "created_at", "updated_at")

    def has_add_permission(self, request) -> bool:
        return False


@admin.register(ReferenceCounter)
class ReferenceCounterAdmin(admin.ModelAdmin):
    list_display = ("prefix", "year", "last_number")
    readonly_fields = ("prefix", "year", "last_number")

    def has_add_permission(self, request) -> bool:
        return False

    def has_delete_permission(self, request, obj=None) -> bool:
        return False
