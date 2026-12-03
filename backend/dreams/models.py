from django.conf import settings
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models
from django.utils import timezone

# Fixed list of emotions people can attach to a dream. A fixed vocabulary keeps
# the data consistent and comparable for research.
EMOTIONS = [
    ("joy", "Joy"),
    ("love", "Love"),
    ("calm", "Calm"),
    ("wonder", "Wonder"),
    ("excitement", "Excitement"),
    ("fear", "Fear"),
    ("anxiety", "Anxiety"),
    ("sadness", "Sadness"),
    ("anger", "Anger"),
    ("shame", "Shame"),
    ("confusion", "Confusion"),
    ("disgust", "Disgust"),
    ("surprise", "Surprise"),
    ("nostalgia", "Nostalgia"),
]


class Emotion(models.Model):
    code = models.SlugField(max_length=30, unique=True)
    label = models.CharField(max_length=50)

    class Meta:
        ordering = ["label"]

    def __str__(self):
        return self.label


class Tag(models.Model):
    name = models.SlugField(max_length=50, unique=True)

    class Meta:
        ordering = ["name"]

    def __str__(self):
        return self.name


class Theme(models.Model):
    """An automatically detected category: a typical theme, a setting or a character."""

    GROUPS = [("theme", "Theme"), ("setting", "Setting"), ("character", "Character")]
    slug = models.SlugField(max_length=40, unique=True)
    name = models.CharField(max_length=80)
    group = models.CharField(max_length=20, choices=GROUPS)

    class Meta:
        ordering = ["group", "name"]

    def __str__(self):
        return self.name


def rating_field(help_text):
    return models.PositiveSmallIntegerField(
        null=True,
        blank=True,
        validators=[MinValueValidator(1), MaxValueValidator(5)],
        help_text=help_text,
    )


class Dream(models.Model):
    class SleepType(models.TextChoices):
        NIGHT = "night", "Night sleep"
        NAP = "nap", "Nap"

    class Visibility(models.TextChoices):
        PUBLIC = "public", "Public (shows my pen name)"
        ANONYMOUS = "anonymous", "Anonymous (other users won't see my pen name)"
        PRIVATE = "private", "Private (hidden from other users)"

    class Audience(models.TextChoices):
        # Only "adult" is used for now. A separate, walled-off teen section
        # can be added later without changing the table.
        ADULT = "adult", "Adult"
        TEEN = "teen", "Teen"

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="dreams"
    )
    title = models.CharField(max_length=200)
    content = models.TextField()

    # When and how the person slept
    dream_date = models.DateField(default=timezone.localdate, help_text="Date of the night/nap")
    sleep_type = models.CharField(max_length=10, choices=SleepType.choices, default=SleepType.NIGHT)
    bedtime = models.TimeField(null=True, blank=True)
    wake_time = models.TimeField(null=True, blank=True)
    sleep_quality = rating_field("1 = very poor, 5 = excellent")

    # What kind of dream it was
    is_lucid = models.BooleanField(default=False)
    is_nightmare = models.BooleanField(default=False)
    is_recurring = models.BooleanField(default=False)
    vividness = rating_field("1 = very faint, 5 = extremely vivid")
    emotions = models.ManyToManyField(Emotion, blank=True, related_name="dreams")
    tags = models.ManyToManyField(Tag, blank=True, related_name="dreams")

    # Privacy and consent
    visibility = models.CharField(
        max_length=10, choices=Visibility.choices, default=Visibility.PUBLIC
    )
    research_consent = models.BooleanField(
        default=False,
        help_text="User agreed to include this dream, anonymised, in research datasets.",
    )
    audience = models.CharField(max_length=10, choices=Audience.choices, default=Audience.ADULT)

    themes = models.ManyToManyField(Theme, through="DreamTheme", blank=True, related_name="dreams")

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [models.Index(fields=["visibility", "-created_at"])]

    def __str__(self):
        return self.title


class DreamTheme(models.Model):
    """A theme detected in a dream. The author can reject a wrong one."""

    dream = models.ForeignKey(Dream, on_delete=models.CASCADE, related_name="dream_themes")
    theme = models.ForeignKey(Theme, on_delete=models.CASCADE)
    matches = models.JSONField(default=list, help_text="Words that triggered this theme")
    rejected = models.BooleanField(default=False, help_text="The author said this theme is wrong")

    class Meta:
        unique_together = [("dream", "theme")]
