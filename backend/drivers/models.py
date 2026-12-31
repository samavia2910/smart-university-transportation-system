from django.conf import settings
from django.db import models


class DriverProfile(models.Model):
    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE,
                                related_name="driver_profile")
    license_number = models.CharField(max_length=30, unique=True)
    license_expiry = models.DateField()
    experience_years = models.PositiveSmallIntegerField(default=0)

    class Meta:
        ordering = ["user__first_name", "id"]

    def __str__(self):
        return f"{self.user.get_full_name()} ({self.license_number})"
