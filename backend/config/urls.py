from django.contrib import admin
from django.urls import include, path

from apps.accounts.views import ProfileView

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/v1/auth/", include("apps.accounts.urls")),
    path("api/v1/profile/", ProfileView.as_view(), name="profile"),
    path("api/v1/", include("apps.subscriptions.urls")),
    path("api/v1/", include("apps.requests.urls")),
    path("api/v1/", include("apps.payments.urls")),
    path("api/v1/", include("apps.meetings.urls")),
]

admin.site.site_header = "Student Assistance Platform"
admin.site.site_title = "Student Assistance Platform"
admin.site.index_title = "Operations"
