from rest_framework import mixins, viewsets
from rest_framework.permissions import AllowAny
from rest_framework.throttling import ScopedRateThrottle

from accounts.permissions import IsAdmin, IsAdminOrReadOnly

from .models import Announcement, ContactMessage
from .serializers import AnnouncementSerializer, ContactMessageSerializer


class AnnouncementViewSet(viewsets.ModelViewSet):
    permission_classes = [IsAdminOrReadOnly]
    serializer_class = AnnouncementSerializer
    filterset_fields = ["category", "audience", "is_published"]
    search_fields = ["title", "body"]

    def get_queryset(self):
        return Announcement.objects.visible_to(self.request.user).select_related("route")

    def perform_create(self, serializer):
        serializer.save(created_by=self.request.user)


class ContactMessageViewSet(mixins.CreateModelMixin, mixins.ListModelMixin,
                            mixins.UpdateModelMixin, mixins.DestroyModelMixin,
                            viewsets.GenericViewSet):
    """Anyone may send a message; only administrators may read, mark or delete them."""

    serializer_class = ContactMessageSerializer
    queryset = ContactMessage.objects.all()
    filterset_fields = ["is_read"]
    search_fields = ["name", "email", "subject", "message"]
    throttle_scope = "contact"

    def get_permissions(self):
        return [AllowAny()] if self.action == "create" else [IsAdmin()]

    def get_throttles(self):
        return [ScopedRateThrottle()] if self.action == "create" else []
