from django.urls import path

from apps.requests import views

urlpatterns = [
    path("requests/", views.RequestListCreateView.as_view(), name="request-list"),
    path("requests/<uuid:pk>/", views.RequestDetailView.as_view(), name="request-detail"),
    path("requests/<uuid:pk>/status/", views.RequestStatusView.as_view(), name="request-status"),
    path("requests/<uuid:pk>/files/", views.RequestFileView.as_view(), name="request-files"),
    path("files/<uuid:pk>/download/", views.FileDownloadView.as_view(), name="file-download"),
    path("dashboard/student/", views.StudentDashboardView.as_view(), name="dashboard-student"),
    path("dashboard/helper/", views.HelperDashboardView.as_view(), name="dashboard-helper"),
]
