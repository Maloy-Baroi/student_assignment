from django.urls import path

from apps.subscriptions import views

urlpatterns = [
    path("plans/", views.PlanListView.as_view(), name="plan-list"),
    path("subscriptions/", views.SubscriptionListCreateView.as_view(), name="subscription-list"),
    path("subscriptions/current/", views.CurrentSubscriptionView.as_view(),
         name="subscription-current"),
]
