"""Shared handling for records made of a user account plus a role profile."""
from django.db import transaction
from rest_framework import serializers

from .models import User
from .serializers import check_password_strength, unique_email


class ProfileWithUserSerializer(serializers.ModelSerializer):
    role = None

    first_name = serializers.CharField(source="user.first_name", max_length=150)
    last_name = serializers.CharField(source="user.last_name", max_length=150, allow_blank=True,
                                      required=False)
    full_name = serializers.CharField(source="user.get_full_name", read_only=True)
    email = serializers.EmailField(source="user.email")
    phone = serializers.CharField(source="user.phone", max_length=15, allow_blank=True, required=False,
                                  validators=User._meta.get_field("phone").validators)
    is_active = serializers.BooleanField(source="user.is_active", required=False)

    USER_FIELDS = ["first_name", "last_name", "full_name", "email", "phone", "is_active"]

    def validate_email(self, value):
        return unique_email(value, self.instance.user if self.instance else None)

    @transaction.atomic
    def create(self, data):
        password = data.pop("password")
        user = User(role=self.role, **data.pop("user"))
        check_password_strength(password, user)
        user.set_password(password)
        user.save()
        return self.Meta.model.objects.create(user=user, **data)

    @transaction.atomic
    def update(self, instance, data):
        password = data.pop("password", None)
        user = instance.user
        for key, value in data.pop("user", {}).items():
            setattr(user, key, value)
        if password:
            check_password_strength(password, user)
            user.set_password(password)
        user.save()
        return super().update(instance, data)
