from rest_framework import serializers

from accounts.profiles import ProfileWithUserSerializer

from .models import StudentProfile


class StudentSerializer(ProfileWithUserSerializer):
    role = "student"
    joined = serializers.DateTimeField(source="user.date_joined", read_only=True)
    assignment = serializers.SerializerMethodField()

    class Meta:
        model = StudentProfile
        fields = ["id", *ProfileWithUserSerializer.USER_FIELDS, "registration_number", "department",
                  "semester", "address", "joined", "assignment"]

    def get_assignment(self, student):
        assignment = getattr(student, "assignment", None)
        if not assignment:
            return None
        return {"id": assignment.id, "bus_number": assignment.bus.bus_number,
                "route_name": assignment.pickup_point.route.name,
                "pickup_point_name": assignment.pickup_point.name}
