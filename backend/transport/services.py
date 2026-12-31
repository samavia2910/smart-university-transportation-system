"""Seat allocation. Rows are locked so two administrators cannot overfill a bus."""
from django.db import transaction
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from .models import Bus, TransportAssignment, TransportRequest


def allocate_seat(student, bus, pickup_point):
    """Give a student a seat, replacing any seat they already hold. Call inside a transaction."""
    bus = Bus.objects.select_for_update().get(pk=bus.pk)
    if bus.status != Bus.Status.ACTIVE:
        raise ValidationError({"bus": [f"Bus {bus.bus_number} is not in service."]})
    if bus.route_id != pickup_point.route_id:
        raise ValidationError({"bus": [f"Bus {bus.bus_number} does not serve {pickup_point.name}."]})
    taken = bus.assignments.exclude(student=student).count()
    if taken >= bus.capacity:
        raise ValidationError({"bus": [f"Bus {bus.bus_number} is full ({bus.capacity} seats)."]})
    assignment, _ = TransportAssignment.objects.update_or_create(
        student=student, defaults={"bus": bus, "pickup_point": pickup_point})
    return assignment


@transaction.atomic
def review_request(request_id, reviewer, new_status, remarks="", bus=None):
    item = (TransportRequest.objects.select_for_update(of=("self",))
            .select_related("student", "pickup_point").get(pk=request_id))
    if item.status != TransportRequest.Status.PENDING:
        raise ValidationError({"detail": f"This request was already {item.status}."})
    if new_status == TransportRequest.Status.APPROVED:
        allocate_seat(item.student, bus, item.pickup_point)
    item.status = new_status
    item.admin_remarks = remarks
    item.reviewed_by = reviewer
    item.reviewed_at = timezone.now()
    item.save()
    return item
