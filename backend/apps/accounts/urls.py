from django.urls import path

from apps.accounts import views

urlpatterns = [
    path("register/", views.RegisterView.as_view(), name="auth-register"),
    path("login/", views.LoginView.as_view(), name="auth-login"),
    path("refresh/", views.RefreshView.as_view(), name="auth-refresh"),
    path("logout/", views.LogoutView.as_view(), name="auth-logout"),
    path("password/", views.ChangePasswordView.as_view(), name="auth-password"),
    path("integrity-notice/", views.IntegrityNoticeView.as_view(), name="auth-integrity"),
]
