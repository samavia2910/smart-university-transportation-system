from datetime import datetime, timedelta

from django.db import transaction
from rest_framework import serializers

from students.models import StudentProfile

from .models import (Bus, BusSchedule, FeeRecord, PickupPoint, Route, TransportAssignment,
                     TransportRequest)
from .services import allocate_seat


def minutes_between(start, end):
    day = datetime.min
    return int((datetime.combine(day, end) - datetime.combine(day, start)).total_seconds() // 60)


def shift(time, minutes):
    return (datetime.combine(datetime(2000, 1, 1), time) + timedelta(minutes=minutes)).time()


class PickupPointSerializer(serializers.ModelSerializer):
    route_name = serializers.CharField(source="route.name", read_only=True)
    route_code = serializers.CharField(source="route.code", read_only=True)

    class Meta:
        model = PickupPoint
        fields = ["id", "route", "route_name", "route_code", "name", "area", "fare", "minutes_from_start",
                  "latitude", "longitude"]

    def validate(self, attrs):
        def value(name):
            return attrs.get(name, getattr(self.instance, name, None))

        if (value("latitude") is None) != (value("longitude") is None):
            raise serializers.ValidationError(
                {"latitude": "Enter both latitude and longitude, or leave both empty."})
        if (self.instance and "route" in attrs and attrs["route"] != self.instance.route
                and (self.instance.requests.exists() or self.instance.assignments.exists())):
            raise serializers.ValidationError(
                {"route": "Students already use this stop, so it cannot move to another route."})
        return attrs


class RouteSerializer(serializers.ModelSerializer):
    pickup_points = PickupPointSerializer(many=True, read_only=True)
    buses = serializers.SerializerMethodField()

    class Meta:
        model = Route
        fields = ["id", "code", "name", "description", "is_active", "pickup_points", "buses"]

    def get_buses(self, route):
        return [{"id": b.id, "bus_number": b.bus_number, "status": b.status} for b in route.buses.all()]


class BusSerializer(serializers.ModelSerializer):
    route_name = serializers.CharField(source="route.name", read_only=True, default=None)
    route_code = serializers.CharField(source="route.code", read_only=True, default=None)
    driver_name = serializers.CharField(source="driver.user.get_full_name", read_only=True,
                                        default=None)
    status_label = serializers.CharField(source="get_status_display", read_only=True)
    seats_taken = serializers.SerializerMethodField()
    seats_available = serializers.SerializerMethodField()

    class Meta:
        model = Bus
        fields = ["id", "bus_number", "registration_plate", "model", "capacity", "status",
                  "status_label", "route", "route_name", "route_code", "driver", "driver_name",
                  "seats_taken", "seats_available"]

    def get_seats_taken(self, bus):
        taken = getattr(bus, "seats_taken", None)
        return bus.assignments.count() if taken is None else taken

    def get_seats_available(self, bus):
        return max(bus.capacity - self.get_seats_taken(bus), 0)

    def validate(self, attrs):
        if self.instance:
            taken = self.instance.assignments.count()
            if attrs.get("capacity", self.instance.capacity) < taken:
                raise serializers.ValidationError(
                    {"capacity": f"{taken} students already have seats on this bus."})
            if "route" in attrs and attrs["route"] != self.instance.route:
                if taken:
                    raise serializers.ValidationError(
                        {"route": f"{taken} students are assigned to this bus on its current route. "
                                  "Move them first."})
                if attrs["route"] is None and self.instance.schedules.exists():
                    raise serializers.ValidationError(
                        {"route": "This bus has schedules. Delete them before removing its route."})
        return attrs


class ScheduleSerializer(serializers.ModelSerializer):
    bus_number = serializers.CharField(source="bus.bus_number", read_only=True)
    route = serializers.IntegerField(source="bus.route_id", read_only=True)
    route_name = serializers.CharField(source="bus.route.name", read_only=True, default=None)
    route_code = serializers.CharField(source="bus.route.code", read_only=True, default=None)
    direction_label = serializers.CharField(source="get_direction_display", read_only=True)
    days_label = serializers.CharField(source="get_days_display", read_only=True)
    stops = serializers.SerializerMethodField()

    class Meta:
        model = BusSchedule
        fields = ["id", "bus", "bus_number", "route", "route_name", "route_code", "direction",
                  "direction_label", "days", "days_label", "departure_time", "arrival_time",
                  "is_active", "stops"]

    def get_stops(self, schedule):
        """Timetabled time at each stop. 

        The return trip visits the stops in reverse, assuming it takes as long as the morning run.
        """
        if not schedule.bus.route:
            return []
        points = list(schedule.bus.route.pickup_points.all())
        if schedule.direction == BusSchedule.Direction.TO_CAMPUS:
            return [{"id": p.id, "name": p.name,
                     "time": shift(schedule.departure_time, p.minutes_from_start).strftime("%H:%M")}
                    for p in points]
        return [{"id": p.id, "name": p.name,
                 "time": shift(schedule.arrival_time, -p.minutes_from_start).strftime("%H:%M")}
                for p in reversed(points)]

    def validate(self, attrs):
        def value(name, default=None):
            return attrs.get(name, getattr(self.instance, name, default))

        bus, start, end = value("bus"), value("departure_time"), value("arrival_time")
        days, active = value("days", "weekdays"), value("is_active", True)
        if not bus.route:
            raise serializers.ValidationError({"bus": "Assign this bus to a route first."})
        if end <= start:
            raise serializers.ValidationError(
                {"arrival_time": "Arrival must be later than departure."})
        longest = max((p.minutes_from_start for p in bus.route.pickup_points.all()), default=0)
        if minutes_between(start, end) < longest:
            raise serializers.ValidationError(
                {"arrival_time": f"The last stop is {longest} minutes into this route, "
                                 "so the trip must be at least that long."})
        if active:
            clashes = BusSchedule.objects.filter(bus=bus, is_active=True, departure_time__lt=end,
                                                 arrival_time__gt=start)
            if days != "daily":
                clashes = clashes.filter(days__in=[days, "daily"])
            if self.instance:
                clashes = clashes.exclude(pk=self.instance.pk)
            clash = clashes.first()
            if clash:
                raise serializers.ValidationError(
                    {"departure_time": f"{bus.bus_number} already has a trip from "
                                       f"{clash.departure_time:%H:%M} to {clash.arrival_time:%H:%M}."})
        return attrs


class StudentSummaryMixin(serializers.Serializer):
    student_name = serializers.CharField(source="student.user.get_full_name", read_only=True)
    registration_number = serializers.CharField(source="student.registration_number", read_only=True)


class RequestSerializer(StudentSummaryMixin, serializers.ModelSerializer):
    route = serializers.IntegerField(source="pickup_point.route_id", read_only=True)
    route_name = serializers.CharField(source="pickup_point.route.name", read_only=True)
    pickup_point_name = serializers.CharField(source="pickup_point.name", read_only=True)

    class Meta:
        model = TransportRequest
        fields = ["id", "student", "student_name", "registration_number", "route", "route_name",
                  "pickup_point", "pickup_point_name", "note", "status", "admin_remarks",
                  "reviewed_at", "created_at"]
        read_only_fields = ["student", "status", "admin_remarks", "reviewed_at"]

    def validate_pickup_point(self, point):
        if not point.route.is_active:
            raise serializers.ValidationError("This route is not running at the moment.")
        return point

    @transaction.atomic
    def create(self, data):
        # Locking the student row stops a double click creating two pending requests.
        student = StudentProfile.objects.select_for_update().get(user=self.context["request"].user)
        if student.requests.filter(status=TransportRequest.Status.PENDING).exists():
            raise serializers.ValidationError(
                {"detail": "You already have a pending request. Cancel it before sending another."})
        if TransportAssignment.objects.filter(student=student,
                                              pickup_point=data["pickup_point"]).exists():
            raise serializers.ValidationError(
                {"pickup_point": ["You are already assigned to this pickup point."]})
        return TransportRequest.objects.create(student=student, **data)


class ApproveSerializer(serializers.Serializer):
    bus = serializers.PrimaryKeyRelatedField(queryset=Bus.objects.all())
    remarks = serializers.CharField(max_length=500, required=False, allow_blank=True, default="")


class RejectSerializer(serializers.Serializer):
    remarks = serializers.CharField(max_length=500, error_messages={
        "blank": "Tell the student why the request was rejected.",
        "required": "Tell the student why the request was rejected."})


class AssignmentSerializer(StudentSummaryMixin, serializers.ModelSerializer):
    bus_number = serializers.CharField(source="bus.bus_number", read_only=True)
    route = serializers.IntegerField(source="pickup_point.route_id", read_only=True)
    route_name = serializers.CharField(source="pickup_point.route.name", read_only=True)
    pickup_point_name = serializers.CharField(source="pickup_point.name", read_only=True)

    class Meta:
        model = TransportAssignment
        fields = ["id", "student", "student_name", "registration_number", "bus", "bus_number",
                  "route", "route_name", "pickup_point", "pickup_point_name", "created_at",
                  "updated_at"]

    @transaction.atomic
    def create(self, data):
        return allocate_seat(data["student"], data["bus"], data["pickup_point"])

    @transaction.atomic
    def update(self, instance, data):
        if data.get("student", instance.student) != instance.student:
            raise serializers.ValidationError(
                {"student": ["An assignment cannot be moved to another student."]})
        return allocate_seat(instance.student, data.get("bus", instance.bus),
                             data.get("pickup_point", instance.pickup_point))


class FeeSerializer(StudentSummaryMixin, serializers.ModelSerializer):
    is_paid = serializers.SerializerMethodField()

    class Meta:
        model = FeeRecord
        fields = ["id", "student", "student_name", "registration_number", "month", "amount",
                  "paid_on", "is_paid"]

    def get_is_paid(self, fee):
        return fee.paid_on is not None

    def validate_month(self, value):
        return value.replace(day=1)
