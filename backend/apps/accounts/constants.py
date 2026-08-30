from django.db import models


class UserRole(models.TextChoices):
    STUDENT = "STUDENT", "Student"
    HELPER = "HELPER", "Helper"
    ADMIN = "ADMIN", "Admin"
