from django.db import migrations

CATEGORIES = [
    ("general", "General", "Anything about dreams and sleep"),
    ("interpretation", "What does it mean?", "Share a dream and talk about what it might mean"),
    ("lucid-dreaming", "Lucid Dreaming", "Techniques, experiences and questions"),
    ("nightmares", "Nightmares", "Coping with and talking about bad dreams"),
    ("recurring-dreams", "Recurring Dreams", "Dreams that keep coming back"),
    ("dream-science", "Dream Science", "Research, articles and how dreaming works"),
    ("sleep", "Sleep", "Sleep habits, naps, sleep quality"),
]


def seed(apps, schema_editor):
    Category = apps.get_model("forum", "Category")
    for position, (slug, name, description) in enumerate(CATEGORIES):
        Category.objects.update_or_create(
            slug=slug, defaults={"name": name, "description": description, "position": position}
        )


def unseed(apps, schema_editor):
    apps.get_model("forum", "Category").objects.filter(slug__in=[c[0] for c in CATEGORIES]).delete()


class Migration(migrations.Migration):
    dependencies = [("forum", "0001_initial")]
    operations = [migrations.RunPython(seed, unseed)]
