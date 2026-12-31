from rest_framework import serializers

from .models import Announcement, ContactMessage


class AnnouncementSerializer(serializers.ModelSerializer):
    category_label = serializers.CharField(source="get_category_display", read_only=True)
    audience_label = serializers.CharField(source="get_audience_display", read_only=True)
    route_name = serializers.CharField(source="route.name", read_only=True, default=None)

    class Meta:
        model = Announcement
        fields = ["id", "title", "body", "category", "category_label", "audience", "audience_label",
                  "route", "route_name", "is_published", "created_at"]


class ContactMessageSerializer(serializers.ModelSerializer):
    class Meta:
        model = ContactMessage
        fields = ["id", "name", "email", "subject", "message", "is_read", "created_at"]

    def get_fields(self):
        fields = super().get_fields()
        editable = {"is_read"} if self.instance else {"name", "email", "subject", "message"}
        for name, field in fields.items():
            field.read_only = name not in editable
            if field.read_only:
                field.required = False
        return fields
