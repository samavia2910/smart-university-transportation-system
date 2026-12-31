from django.db import transaction
from django.db.models import Count
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django_filters import rest_framework as filters
from rest_framework import mixins, serializers, status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from accounts.permissions import IsAdmin, IsAdminOrReadOnly, IsStudent

from .models import (Bus, BusSchedule, FeeRecord, PickupPoint, Route, TransportAssignment,
                     TransportRequest)
from .serializers import (ApproveSerializer, AssignmentSerializer, BusSerializer, FeeSerializer,
                          PickupPointSerializer, RejectSerializer, RequestSerializer,
                          RouteSerializer, ScheduleSerializer)
from .services import review_request


def bus_queryset():
    return Bus.objects.select_related("route", "driver__user").annotate(
        seats_taken=Count("assignments")).order_by("bus_number")


def schedule_queryset():
    return BusSchedule.objects.select_related("bus__route").prefetch_related(
        "bus__route__pickup_points")


class RoleScopedMixin:
    """Admins see everything, students see what is in service, drivers only their own bus."""

    student_scope = {}
    driver_lookup = None

    def get_queryset(self):
        queryset = super().get_queryset()
        user = self.request.user
        if user.role == "admin":
            return queryset
        if user.role == "driver":
            return queryset.filter(**{self.driver_lookup: user})
        return queryset.filter(**self.student_scope)


class RouteViewSet(RoleScopedMixin, viewsets.ModelViewSet):
    permission_classes = [IsAdminOrReadOnly]
    serializer_class = RouteSerializer
    queryset = Route.objects.prefetch_related("pickup_points__route", "buses").distinct()
    student_scope = {"is_active": True}
    driver_lookup = "buses__driver__user"
    filterset_fields = ["is_active"]
    search_fields = ["code", "name", "description", "pickup_points__name",
                     "pickup_points__area"]


class PickupPointViewSet(RoleScopedMixin, viewsets.ModelViewSet):
    permission_classes = [IsAdminOrReadOnly]
    serializer_class = PickupPointSerializer
    queryset = PickupPoint.objects.select_related("route")
    student_scope = {"route__is_active": True}
    driver_lookup = "route__buses__driver__user"
    filterset_fields = ["route"]
    search_fields = ["name", "area", "route__name", "route__code"]


class BusViewSet(RoleScopedMixin, viewsets.ModelViewSet):
    permission_classes = [IsAdminOrReadOnly]
    serializer_class = BusSerializer
    student_scope = {"status": Bus.Status.ACTIVE}
    driver_lookup = "driver__user"
    filterset_fields = ["status", "route"]
    search_fields = ["bus_number", "registration_plate", "model", "route__name",
                     "driver__user__first_name", "driver__user__last_name"]
    queryset = bus_queryset()


class ScheduleViewSet(RoleScopedMixin, viewsets.ModelViewSet):
    permission_classes = [IsAdminOrReadOnly]
    serializer_class = ScheduleSerializer
    queryset = schedule_queryset()
    student_scope = {"is_active": True, "bus__status": Bus.Status.ACTIVE,
                     "bus__route__is_active": True}
    driver_lookup = "bus__driver__user"
    filterset_fields = {"bus": ["exact"], "bus__route": ["exact"], "direction": ["exact"],
                        "days": ["exact"], "is_active": ["exact"]}
    search_fields = ["bus__bus_number", "bus__route__name", "bus__route__code"]


class RequestFilter(filters.FilterSet):
    route = filters.NumberFilter(field_name="pickup_point__route")

    class Meta:
        model = TransportRequest
        fields = ["status", "student"]


class RequestViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, mixins.CreateModelMixin,
                     viewsets.GenericViewSet):
    """Students send and cancel their own requests; administrators approve or reject them."""

    serializer_class = RequestSerializer
    filterset_class = RequestFilter
    search_fields = ["student__registration_number", "student__user__first_name",
                     "student__user__last_name", "pickup_point__name", "pickup_point__route__name"]

    def get_permissions(self):
        if self.action in ("create", "cancel"):
            return [IsStudent()]
        if self.action in ("approve", "reject"):
            return [IsAdmin()]
        return [(IsAdmin | IsStudent)()]

    def get_queryset(self):
        queryset = TransportRequest.objects.select_related("student__user", "pickup_point__route")
        user = self.request.user
        return queryset if user.role == "admin" else queryset.filter(student__user=user)

    def _review(self, request, serializer_class, new_status):
        item = self.get_object()
        serializer = serializer_class(data=request.data)
        serializer.is_valid(raise_exception=True)
        reviewed = review_request(item.pk, request.user, new_status, **serializer.validated_data)
        return Response(self.get_serializer(reviewed).data)

    @action(detail=True, methods=["post"])
    def approve(self, request, pk=None):
        return self._review(request, ApproveSerializer, TransportRequest.Status.APPROVED)

    @action(detail=True, methods=["post"])
    def reject(self, request, pk=None):
        return self._review(request, RejectSerializer, TransportRequest.Status.REJECTED)

    @action(detail=True, methods=["post"])
    def cancel(self, request, pk=None):
        item = self.get_object()
        changed = TransportRequest.objects.filter(
            pk=item.pk, status=TransportRequest.Status.PENDING
        ).update(status=TransportRequest.Status.CANCELLED)
        if not changed:
            raise serializers.ValidationError({"detail": "Only pending requests can be cancelled."})
        item.refresh_from_db()
        return Response(self.get_serializer(item).data)


class AssignmentViewSet(viewsets.ModelViewSet):
    permission_classes = [IsAdmin]
    serializer_class = AssignmentSerializer
    queryset = TransportAssignment.objects.select_related("student__user", "bus",
                                                          "pickup_point__route")
    filterset_fields = {"bus": ["exact"], "pickup_point__route": ["exact"]}
    search_fields = ["student__registration_number", "student__user__first_name",
                     "student__user__last_name", "bus__bus_number", "pickup_point__name"]


class FeeFilter(filters.FilterSet):
    is_paid = filters.BooleanFilter(field_name="paid_on", lookup_expr="isnull", exclude=True)

    class Meta:
        model = FeeRecord
        fields = ["student", "month"]


class FeeViewSet(viewsets.ModelViewSet):
    """Students can read their own fees; only administrators create and update them."""

    serializer_class = FeeSerializer
    filterset_class = FeeFilter
    search_fields = ["student__registration_number", "student__user__first_name",
                     "student__user__last_name"]

    def get_permissions(self):
        if self.action in ("list", "retrieve"):
            return [(IsAdmin | IsStudent)()]
        return [IsAdmin()]

    def get_queryset(self):
        queryset = FeeRecord.objects.select_related("student__user")
        user = self.request.user
        return queryset if user.role == "admin" else queryset.filter(student__user=user)

    @action(detail=False, methods=["post"])
    def generate(self, request):
        """Create the month's fee for every assigned student who does not have one yet."""
        class MonthSerializer(serializers.Serializer):
            month = serializers.DateField()

        data = MonthSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        month = data.validated_data["month"].replace(day=1)
        with transaction.atomic():
            due = TransportAssignment.objects.exclude(student__fees__month=month).select_related(
                "pickup_point")
            records = [FeeRecord(student_id=a.student_id, month=month,
                                 amount=a.pickup_point.fare) for a in due]
            FeeRecord.objects.bulk_create(records)
        return Response({"created": len(records)}, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["post"], url_path="toggle-paid")
    def toggle_paid(self, request, pk=None):
        with transaction.atomic():
            fee = get_object_or_404(FeeRecord.objects.select_for_update(), pk=pk)
            fee.paid_on = None if fee.paid_on else timezone.localdate()
            fee.save(update_fields=["paid_on"])
        return Response(self.get_serializer(fee).data)
