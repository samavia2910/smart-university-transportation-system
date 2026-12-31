from django_filters import rest_framework as filters
from rest_framework import mixins, viewsets

from accounts.permissions import IsAdmin

from .models import StudentProfile
from .serializers import StudentSerializer


class StudentFilter(filters.FilterSet):
    is_active = filters.BooleanFilter(field_name="user__is_active")
    assigned = filters.BooleanFilter(field_name="assignment", lookup_expr="isnull", exclude=True)
    route = filters.NumberFilter(field_name="assignment__pickup_point__route")

    class Meta:
        model = StudentProfile
        fields = ["department", "semester"]


class StudentViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, mixins.UpdateModelMixin,
                     mixins.DestroyModelMixin, viewsets.GenericViewSet):
    """Students register themselves; administrators view, correct, deactivate or delete records."""

    permission_classes = [IsAdmin]
    serializer_class = StudentSerializer
    queryset = StudentProfile.objects.select_related(
        "user", "assignment__bus", "assignment__pickup_point__route")
    filterset_class = StudentFilter
    search_fields = ["registration_number", "user__first_name", "user__last_name", "user__email",
                     "department"]

    def perform_destroy(self, instance):
        instance.user.delete()  # Cascades to the profile, requests, assignment and fees.
