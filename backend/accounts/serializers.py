from django.contrib.auth import password_validation
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import transaction
from rest_framework import serializers
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer
from rest_framework_simplejwt.token_blacklist.models import BlacklistedToken, OutstandingToken

from students.models import StudentProfile

from .models import User


def check_password_strength(password, user=None, field="password"):
    try:
        password_validation.validate_password(password, user)
    except DjangoValidationError as exc:
        raise serializers.ValidationError({field: exc.messages})


def unique_email(value, instance=None):
    value = value.strip().lower()
    others = User.objects.filter(email=value)
    if instance:
        others = others.exclude(pk=instance.pk)
    if others.exists():
        raise serializers.ValidationError("An account with this email already exists.")
    return value


class UserSerializer(serializers.ModelSerializer):
    """The signed-in user, with role-specific profile details."""

    full_name = serializers.CharField(source="get_full_name", read_only=True)
    profile = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = ["id", "email", "first_name", "last_name", "full_name", "phone", "role",
                  "date_joined", "profile"]

    def get_profile(self, user):
        if user.role == User.Role.STUDENT and hasattr(user, "student_profile"):
            p = user.student_profile
            return {"registration_number": p.registration_number, "department": p.department,
                    "semester": p.semester, "address": p.address}
        if user.role == User.Role.DRIVER and hasattr(user, "driver_profile"):
            p = user.driver_profile
            return {"license_number": p.license_number, "license_expiry": p.license_expiry,
                    "experience_years": p.experience_years}
        return None


class LoginSerializer(TokenObtainPairSerializer):
    default_error_messages = {"no_active_account": "Incorrect email or password."}

    def validate(self, attrs):
        attrs["email"] = attrs["email"].strip().lower()
        data = super().validate(attrs)
        data["user"] = UserSerializer(self.user).data
        return data


class RegisterSerializer(serializers.Serializer):
    first_name = serializers.CharField(max_length=150)
    last_name = serializers.CharField(max_length=150)
    email = serializers.EmailField()
    phone = serializers.CharField(max_length=15, validators=User._meta.get_field("phone").validators)
    registration_number = serializers.CharField(max_length=20)
    department = serializers.CharField(max_length=100)
    semester = serializers.IntegerField(min_value=1, max_value=12)
    address = serializers.CharField(max_length=255, required=False, allow_blank=True, default="")
    password = serializers.CharField(write_only=True, trim_whitespace=False)
    confirm_password = serializers.CharField(write_only=True, trim_whitespace=False)

    def validate_email(self, value):
        return unique_email(value)

    def validate_registration_number(self, value):
        for validator in StudentProfile._meta.get_field("registration_number").validators:
            try:
                validator(value)
            except DjangoValidationError as exc:
                raise serializers.ValidationError(exc.messages)
        if StudentProfile.objects.filter(registration_number=value).exists():
            raise serializers.ValidationError("This registration number is already registered.")
        return value

    def validate(self, attrs):
        if attrs["password"] != attrs.pop("confirm_password"):
            raise serializers.ValidationError({"confirm_password": "The passwords do not match."})
        user = User(email=attrs["email"], first_name=attrs["first_name"], last_name=attrs["last_name"])
        check_password_strength(attrs["password"], user)
        return attrs

    @transaction.atomic
    def create(self, data):
        profile = {k: data.pop(k) for k in ("registration_number", "department", "semester", "address")}
        # The role is fixed here; it is never read from the request.
        user = User.objects.create_user(role=User.Role.STUDENT, **data)
        StudentProfile.objects.create(user=user, **profile)
        return user


class StudentProfileFieldsSerializer(serializers.ModelSerializer):
    class Meta:
        model = StudentProfile
        fields = ["department", "semester", "address"]


class ProfileUpdateSerializer(serializers.ModelSerializer):
    """Users may edit contact details; email, role and registration number stay fixed."""

    profile = StudentProfileFieldsSerializer(required=False)

    class Meta:
        model = User
        fields = ["first_name", "last_name", "phone", "profile"]

    @transaction.atomic
    def update(self, user, data):
        profile = data.pop("profile", None)
        user = super().update(user, data)
        if profile and user.role == User.Role.STUDENT:
            for key, value in profile.items():
                setattr(user.student_profile, key, value)
            user.student_profile.save()
        return user


class ChangePasswordSerializer(serializers.Serializer):
    current_password = serializers.CharField(trim_whitespace=False)
    new_password = serializers.CharField(trim_whitespace=False)

    def validate_current_password(self, value):
        if not self.context["request"].user.check_password(value):
            raise serializers.ValidationError("Your current password is incorrect.")
        return value

    def validate(self, attrs):
        check_password_strength(attrs["new_password"], self.context["request"].user, "new_password")
        return attrs

    @transaction.atomic
    def save(self):
        user = self.context["request"].user
        user.set_password(self.validated_data["new_password"])
        user.save(update_fields=["password"])
        # Sign out every other session.
        for token in OutstandingToken.objects.filter(user=user):
            BlacklistedToken.objects.get_or_create(token=token)
        return user
