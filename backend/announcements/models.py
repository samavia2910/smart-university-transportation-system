from django.conf import settings
from django.db import models
from django.db.models import Q


class AnnouncementQuerySet(models.QuerySet):
    def visible_to(self, user):
        """Published notices for the user's role, plus those for the route they travel on."""
        if user.role == "admin":
            return self
        if user.role == "student":
            audience, route = "students", Q(route__pickup_points__assignments__student__user=user)
        else:
            audience, route = "drivers", Q(route__buses__driver__user=user)
        return (self.filter(is_published=True, audience__in=["all", audience])
                .filter(Q(route__isnull=True) | route).distinct())


class Announcement(models.Model):
    class Category(models.TextChoices):
        GENERAL = "general", "General"
        SCHEDULE = "schedule", "Schedule change"
        DELAY = "delay", "Delay"
        URGENT = "urgent", "Urgent"

    class Audience(models.TextChoices):
        ALL = "all", "Everyone"
        STUDENTS = "students", "Students"
        DRIVERS = "drivers", "Drivers"

    title = models.CharField(max_length=150)
    body = models.TextField(max_length=3000)
    category = models.CharField(max_length=10, choices=Category.choices, default=Category.GENERAL)
    audience = models.CharField(max_length=10, choices=Audience.choices, default=Audience.ALL)
    # Cascade: clearing the route instead would show a route-only notice to everyone.
    route = models.ForeignKey("transport.Route", on_delete=models.CASCADE, null=True, blank=True,
                              related_name="announcements")
    is_published = models.BooleanField(default=True)
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True,
                                   related_name="+")
    created_at = models.DateTimeField(auto_now_add=True)

    objects = AnnouncementQuerySet.as_manager()

    class Meta:
        ordering = ["-created_at", "-id"]

    def __str__(self):
        return self.title


class ContactMessage(models.Model):
    """A message sent from the public contact page, read by administrators."""

    name = models.CharField(max_length=120)
    email = models.EmailField()
    subject = models.CharField(max_length=150)
    message = models.TextField(max_length=3000)
    is_read = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at", "-id"]

    def __str__(self):
        return self.subject
