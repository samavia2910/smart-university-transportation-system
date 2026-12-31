from django.contrib import admin
from django.urls import include, path
from rest_framework.routers import DefaultRouter

from announcements.views import AnnouncementViewSet, ContactMessageViewSet
from drivers.views import DriverViewSet
from students.views import StudentViewSet
from transport import dashboards, views

router = DefaultRouter()
router.register("students", StudentViewSet)
router.register("drivers", DriverViewSet)
router.register("buses", views.BusViewSet)
router.register("routes", views.RouteViewSet)
router.register("pickup-points", views.PickupPointViewSet)
router.register("schedules", views.ScheduleViewSet)
router.register("requests", views.RequestViewSet, basename="request")
router.register("assignments", views.AssignmentViewSet)
router.register("fees", views.FeeViewSet, basename="fee")
router.register("announcements", AnnouncementViewSet, basename="announcement")
router.register("contact-messages", ContactMessageViewSet)

urlpatterns = [
    path("django-admin/", admin.site.urls),
    path("api/auth/", include("accounts.urls")),
    path("api/public/overview/", dashboards.PublicOverviewView.as_view()),
    path("api/dashboard/admin/", dashboards.AdminDashboardView.as_view()),
    path("api/dashboard/student/", dashboards.StudentDashboardView.as_view()),
    path("api/dashboard/driver/", dashboards.DriverDashboardView.as_view()),
    path("api/reports/", dashboards.ReportsView.as_view()),
    path("api/", include(router.urls)),
]
