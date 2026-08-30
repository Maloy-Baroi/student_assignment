from django.urls import path

from apps.meetings import views

urlpatterns = [
    path("discussions/", views.DiscussionListCreateView.as_view(), name="discussion-list"),
    path("discussions/<uuid:pk>/", views.DiscussionDetailView.as_view(), name="discussion-detail"),
    path("discussions/<uuid:pk>/schedule/", views.DiscussionScheduleView.as_view(),
         name="discussion-schedule"),
    path("discussions/<uuid:pk>/complete/", views.DiscussionCompleteView.as_view(),
         name="discussion-complete"),
]
