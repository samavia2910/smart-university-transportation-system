"""Core transport records.

A pickup point belongs to one route and a bus runs one route, so requests, assignments and
schedules reach the route through those links rather than storing it a second time.
"""
from django.conf import settings
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models


class Route(models.Model):
    code = models.CharField(max_length=10, unique=True)
    name = models.CharField(max_length=120)
    description = models.TextField(blank=True)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ["code"]

    def __str__(self):
        return f"{self.code} - {self.name}"


class PickupPoint(models.Model):
    route = models.ForeignKey(Route, on_delete=models.CASCADE, related_name="pickup_points")
    name = models.CharField(max_length=150)
    area = models.CharField(max_length=120, blank=True)
    fare = models.DecimalField(max_digits=8, decimal_places=2, default=0,
                               validators=[MinValueValidator(0)])
    minutes_from_start = models.PositiveSmallIntegerField(
        default=0, help_text="Scheduled minutes after the bus leaves the first stop towards campus.")
    latitude = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True,
                                   validators=[MinValueValidator(-90), MaxValueValidator(90)])
    longitude = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True,
                                    validators=[MinValueValidator(-180), MaxValueValidator(180)])

    class Meta:
        ordering = ["route", "minutes_from_start", "id"]
        constraints = [models.UniqueConstraint(fields=["route", "name"], name="unique_stop_per_route")]

    def __str__(self):
        return f"{self.name} ({self.route.code})"


class Bus(models.Model):
    class Status(models.TextChoices):
        ACTIVE = "active", "Active"
        MAINTENANCE = "maintenance", "Under maintenance"
        INACTIVE = "inactive", "Inactive"

    bus_number = models.CharField(max_length=20, unique=True)
    registration_plate = models.CharField(max_length=20, unique=True)
    model = models.CharField(max_length=80, blank=True)
    capacity = models.PositiveSmallIntegerField(
        validators=[MinValueValidator(1), MaxValueValidator(100)])
    status = models.CharField(max_length=12, choices=Status.choices, default=Status.ACTIVE)
    route = models.ForeignKey(Route, on_delete=models.PROTECT, null=True, blank=True,
                              related_name="buses")
    driver = models.OneToOneField("drivers.DriverProfile", on_delete=models.SET_NULL, null=True,
                                  blank=True, related_name="bus")

    class Meta:
        ordering = ["bus_number"]
        verbose_name_plural = "buses"

    def __str__(self):
        return self.bus_number


class BusSchedule(models.Model):
    class Direction(models.TextChoices):
        TO_CAMPUS = "to_campus", "To campus"
        FROM_CAMPUS = "from_campus", "From campus"

    class Days(models.TextChoices):
        WEEKDAYS = "weekdays", "Monday to Friday"
        SATURDAY = "saturday", "Saturday"
        DAILY = "daily", "Monday to Saturday"

    bus = models.ForeignKey(Bus, on_delete=models.CASCADE, related_name="schedules")
    direction = models.CharField(max_length=12, choices=Direction.choices)
    days = models.CharField(max_length=10, choices=Days.choices, default=Days.WEEKDAYS)
    departure_time = models.TimeField()
    arrival_time = models.TimeField()
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ["departure_time", "bus__bus_number"]
        constraints = [
            models.UniqueConstraint(fields=["bus", "days", "departure_time"],
                                    name="unique_bus_departure"),
            models.CheckConstraint(condition=models.Q(arrival_time__gt=models.F("departure_time")),
                                   name="arrival_after_departure"),
        ]

    def __str__(self):
        return f"{self.bus} {self.get_direction_display()} {self.departure_time:%H:%M}"


class TransportRequest(models.Model):
    class Status(models.TextChoices):
        PENDING = "pending", "Pending"
        APPROVED = "approved", "Approved"
        REJECTED = "rejected", "Rejected"
        CANCELLED = "cancelled", "Cancelled"

    student = models.ForeignKey("students.StudentProfile", on_delete=models.CASCADE,
                                related_name="requests")
    pickup_point = models.ForeignKey(PickupPoint, on_delete=models.PROTECT, related_name="requests")
    note = models.CharField(max_length=500, blank=True)
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.PENDING,
                              db_index=True)
    admin_remarks = models.CharField(max_length=500, blank=True)
    reviewed_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True,
                                    blank=True, related_name="+")
    reviewed_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at", "-id"]
        verbose_name_plural = "transport requests"

    def __str__(self):
        return f"Request {self.pk} ({self.status})"


class TransportAssignment(models.Model):
    """A student's current seat. One per student; TransportRequest keeps the history."""

    student = models.OneToOneField("students.StudentProfile", on_delete=models.CASCADE,
                                   related_name="assignment")
    bus = models.ForeignKey(Bus, on_delete=models.PROTECT, related_name="assignments")
    pickup_point = models.ForeignKey(PickupPoint, on_delete=models.PROTECT,
                                     related_name="assignments")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["bus__bus_number", "student__registration_number"]
        verbose_name_plural = "student assignments"

    def __str__(self):
        return f"{self.student} on {self.bus}"


class FeeRecord(models.Model):
    """A monthly transport fee. Payment is recorded by the office; no online payment is taken."""

    student = models.ForeignKey("students.StudentProfile", on_delete=models.CASCADE,
                                related_name="fees")
    month = models.DateField(help_text="First day of the month the fee covers.")
    amount = models.DecimalField(max_digits=8, decimal_places=2, validators=[MinValueValidator(0)])
    paid_on = models.DateField(null=True, blank=True)

    class Meta:
        ordering = ["-month", "student__registration_number"]
        constraints = [models.UniqueConstraint(fields=["student", "month"],
                                               name="one_fee_per_student_month")]

    def __str__(self):
        return f"{self.student} {self.month:%b %Y}"
