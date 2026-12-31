from rest_framework import serializers

from accounts.profiles import ProfileWithUserSerializer

from .models import DriverProfile


class DriverSerializer(ProfileWithUserSerializer):
    role = "driver"
    password = serializers.CharField(write_only=True, required=False, trim_whitespace=False)
    bus_number = serializers.SerializerMethodField()

    class Meta:
        model = DriverProfile
        fields = ["id", *ProfileWithUserSerializer.USER_FIELDS, "license_number", "license_expiry",
                  "experience_years", "password", "bus_number"]

    def get_bus_number(self, driver):
        bus = getattr(driver, "bus", None)
        return bus.bus_number if bus else None

    def validate(self, attrs):
        if not self.instance and not attrs.get("password"):
            raise serializers.ValidationError({"password": "Set a password for the new driver."})
        return attrs
