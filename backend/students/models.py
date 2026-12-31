from django.conf import settings
from django.core.validators import MaxValueValidator, MinValueValidator, RegexValidator
from django.db import models


class StudentProfile(models.Model):
    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE,
                                related_name="student_profile")
    registration_number = models.CharField(
        max_length=20, unique=True,
        validators=[RegexValidator(r"^\d{8}$", "Enter your 8-digit registration number.")])
    department = models.CharField(max_length=100)
    semester = models.PositiveSmallIntegerField(
        validators=[MinValueValidator(1), MaxValueValidator(12)])
    address = models.CharField(max_length=255, blank=True)

    class Meta:
        ordering = ["registration_number"]

    def __str__(self):
        return f"{self.registration_number} - {self.user.get_full_name()}"
