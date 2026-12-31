"""Read-only endpoints that combine records for dashboards, reports and the home page."""
from django.db.models import Count, Q, Sum
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.permissions import IsAdmin, IsDriver, IsStudent
from announcements.models import Announcement
from announcements.serializers import AnnouncementSerializer
from drivers.models import DriverProfile
from students.models import StudentProfile

from .models import Bus, FeeRecord, PickupPoint, Route, TransportAssignment, TransportRequest
from .serializers import BusSerializer, RequestSerializer, RouteSerializer, ScheduleSerializer
from .views import bus_queryset, schedule_queryset


def recent_announcements(user, limit=4):
    items = Announcement.objects.visible_to(user).select_related("route")[:limit]
    return AnnouncementSerializer(items, many=True).data


def request_counts(queryset):
    counts = dict(queryset.order_by().values_list("status").annotate(n=Count("id")))
    return {value: counts.get(value, 0) for value in TransportRequest.Status.values}


def route_stats():
    """Seats and demand per route. Counted separately so the joins do not multiply."""
    seats, buses = {}, {}
    for bus in Bus.objects.filter(status=Bus.Status.ACTIVE, route__isnull=False):
        seats[bus.route_id] = seats.get(bus.route_id, 0) + bus.capacity
        buses[bus.route_id] = buses.get(bus.route_id, 0) + 1
    students = dict(TransportAssignment.objects.order_by().values_list("pickup_point__route")
                    .annotate(n=Count("id")))
    pending = dict(TransportRequest.objects.filter(status="pending").order_by()
                   .values_list("pickup_point__route").annotate(n=Count("id")))
    routes = Route.objects.annotate(stop_count=Count("pickup_points"))
    return [{"id": r.id, "code": r.code, "name": r.name, "stops": r.stop_count,
             "buses": buses.get(r.id, 0), "seats": seats.get(r.id, 0),
             "students": students.get(r.id, 0), "pending": pending.get(r.id, 0)} for r in routes]


def route_detail(route_id):
    route = Route.objects.prefetch_related("pickup_points__route", "buses").get(pk=route_id)
    return RouteSerializer(route).data


def assignment_payload(assignment):
    bus = bus_queryset().get(pk=assignment.bus_id)
    route = route_detail(assignment.pickup_point.route_id)
    return {
        "bus": BusSerializer(bus).data,
        "driver_phone": bus.driver.user.phone if bus.driver else None,
        "route": route,
        "pickup_point": assignment.pickup_point_id,
        "pickup_point_name": assignment.pickup_point.name,
        "schedules": ScheduleSerializer(
            schedule_queryset().filter(bus=bus, is_active=True), many=True).data,
        "assigned_on": assignment.updated_at,
    }


class AdminDashboardView(APIView):
    permission_classes = [IsAdmin]

    def get(self, request):
        requests = TransportRequest.objects.select_related("student__user", "pickup_point__route")
        return Response({
            "students": StudentProfile.objects.count(),
            "buses": Bus.objects.count(),
            "active_buses": Bus.objects.filter(status=Bus.Status.ACTIVE).count(),
            "routes": Route.objects.count(),
            "drivers": DriverProfile.objects.count(),
            "pickup_points": PickupPoint.objects.count(),
            "assigned_students": TransportAssignment.objects.count(),
            "requests": request_counts(TransportRequest.objects.all()),
            "route_stats": route_stats(),
            "pending_requests": RequestSerializer(requests.filter(status="pending")
                                                  .order_by("created_at")[:5], many=True).data,
            "announcements": recent_announcements(request.user),
        })


class StudentDashboardView(APIView):
    permission_classes = [IsStudent]

    def get(self, request):
        student = request.user.student_profile
        mine = student.requests.select_related("student__user", "pickup_point__route")
        assignment = (TransportAssignment.objects.select_related("pickup_point")
                      .filter(student=student).first())
        unpaid = student.fees.filter(paid_on__isnull=True).aggregate(total=Sum("amount"))["total"]
        return Response({
            "assignment": assignment_payload(assignment) if assignment else None,
            "requests": request_counts(student.requests.all()),
            "latest_request": RequestSerializer(mine.first()).data if mine else None,
            "available_buses": Bus.objects.filter(status=Bus.Status.ACTIVE).count(),
            "active_routes": Route.objects.filter(is_active=True).count(),
            "unpaid_fees": unpaid or 0,
            "announcements": recent_announcements(request.user),
        })


class DriverDashboardView(APIView):
    permission_classes = [IsDriver]

    def get(self, request):
        bus = bus_queryset().filter(driver__user=request.user).first()
        boarding = {}
        if bus:
            boarding = dict(TransportAssignment.objects.filter(bus=bus).order_by()
                            .values_list("pickup_point").annotate(n=Count("id")))
        return Response({
            "bus": BusSerializer(bus).data if bus else None,
            "route": route_detail(bus.route_id) if bus and bus.route_id else None,
            "schedules": ScheduleSerializer(schedule_queryset().filter(bus=bus, is_active=True),
                                            many=True).data if bus else [],
            "students_per_stop": boarding,
            "announcements": recent_announcements(request.user),
        })


class ReportsView(APIView):
    permission_classes = [IsAdmin]

    def get(self, request):
        fees = FeeRecord.objects.order_by("-month").values("month").annotate(
            billed=Sum("amount"), collected=Sum("amount", filter=Q(paid_on__isnull=False)),
            students=Count("id"), paid=Count("id", filter=Q(paid_on__isnull=False)))
        return Response({
            "requests": request_counts(TransportRequest.objects.all()),
            "routes": route_stats(),
            "buses": BusSerializer(bus_queryset(), many=True).data,
            "departments": list(StudentProfile.objects.order_by("department").values("department")
                                .annotate(students=Count("id"), assigned=Count("assignment"))),
            "fees": [{**row, "collected": row["collected"] or 0} for row in fees[:12]],
        })


class PublicOverviewView(APIView):
    """What visitors may see before signing in: routes, stops and general notices."""

    permission_classes = [AllowAny]
    authentication_classes = []

    def get(self, request):
        routes = Route.objects.filter(is_active=True).prefetch_related("pickup_points")
        notices = Announcement.objects.filter(is_published=True, audience="all", route__isnull=True)
        return Response({
            "routes": [{"code": r.code, "name": r.name,
                        "stops": [{"name": p.name, "area": p.area, "fare": p.fare}
                                  for p in r.pickup_points.all()]} for r in routes],
            "active_buses": Bus.objects.filter(status=Bus.Status.ACTIVE).count(),
            "pickup_points": PickupPoint.objects.filter(route__is_active=True).count(),
            "announcements": AnnouncementSerializer(notices[:3], many=True).data,
        })
