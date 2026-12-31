from django_filters import rest_framework as filters
from rest_framework import viewsets

from accounts.permissions import IsAdmin

from .models import DriverProfile
from .serializers import DriverSerializer


class DriverFilter(filters.FilterSet):
    is_active = filters.BooleanFilter(field_name="user__is_active")
    has_bus = filters.BooleanFilter(field_name="bus", lookup_expr="isnull", exclude=True)

    class Meta:
        model = DriverProfile
        fields = []


class DriverViewSet(viewsets.ModelViewSet):
    permission_classes = [IsAdmin]
    serializer_class = DriverSerializer
    queryset = DriverProfile.objects.select_related("user", "bus")
    filterset_class = DriverFilter
    search_fields = ["user__first_name", "user__last_name", "user__email", "user__phone",
                     "license_number"]

    def perform_destroy(self, instance):
        instance.user.delete()
