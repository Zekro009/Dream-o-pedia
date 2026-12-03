from django.db import transaction

from .classifier import BY_SLUG, CATEGORIES, classify_dream
from .models import DreamTheme, Theme


def sync_themes():
    """Make sure every category defined in classifier.py exists in the database."""
    for c in CATEGORIES:
        Theme.objects.update_or_create(slug=c.slug, defaults={"name": c.name, "group": c.group})


@transaction.atomic
def apply_themes(dream):
    """(Re)detect a dream's themes, keeping the author's rejections."""
    detected = classify_dream(dream)
    existing = {dt.theme.slug: dt for dt in dream.dream_themes.select_related("theme")}
    for slug, dt in existing.items():
        if slug not in detected:
            dt.delete()
    for slug, matches in detected.items():
        if slug in existing:
            dt = existing[slug]
            if dt.matches != matches:
                dt.matches = matches
                dt.save(update_fields=["matches"])
        else:
            cat = BY_SLUG[slug]
            theme, _ = Theme.objects.get_or_create(slug=slug, defaults={"name": cat.name, "group": cat.group})
            DreamTheme.objects.create(dream=dream, theme=theme, matches=matches)
