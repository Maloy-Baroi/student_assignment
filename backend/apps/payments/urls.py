from django.urls import path

from apps.payments import views

urlpatterns = [
    path("payments/", views.PaymentListView.as_view(), name="payment-list"),
    path("payments/webhook/", views.PaymentWebhookView.as_view(), name="payment-webhook"),
]
