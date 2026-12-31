from django.contrib import admin

from .models import Bus, BusSchedule, FeeRecord, PickupPoint, Route, TransportAssignment, TransportRequest

admin.site.register([Bus, BusSchedule, FeeRecord, PickupPoint, Route, TransportAssignment, TransportRequest])
