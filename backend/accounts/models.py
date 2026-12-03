from datetime import date

from django.conf import settings
from django.db import models

MINIMUM_AGE = 18


def age_on(birth_date, today=None):
    today = today or date.today()
    return today.year - birth_date.year - (
        (today.month, today.day) < (birth_date.month, birth_date.day)
    )


class Profile(models.Model):
    """Extra information about a user. Everything except date of birth is optional."""

    class Gender(models.TextChoices):
        FEMALE = "female", "Female"
        MALE = "male", "Male"
        NON_BINARY = "non_binary", "Non-binary"
        OTHER = "other", "Other"
        PREFER_NOT = "prefer_not", "Prefer not to say"

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="profile"
    )
    date_of_birth = models.DateField()
    gender = models.CharField(max_length=20, choices=Gender.choices, blank=True)
    country = models.CharField(max_length=100, blank=True)
    bio = models.TextField(blank=True, max_length=1000)
    created_at = models.DateTimeField(auto_now_add=True)

    @property
    def age(self):
        return age_on(self.date_of_birth)

    @property
    def age_range(self):
        """Coarse age band, used instead of exact age in research exports."""
        a = self.age
        for low, high in [(18, 24), (25, 34), (35, 44), (45, 54), (55, 64)]:
            if low <= a <= high:
                return f"{low}-{high}"
        return "65+" if a >= 65 else "under-18"

    def __str__(self):
        return f"Profile of {self.user.username}"
