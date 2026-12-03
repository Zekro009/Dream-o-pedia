from django.db import migrations


def seed(apps, schema_editor):
    from dreams.classifier import CATEGORIES

    Theme = apps.get_model("dreams", "Theme")
    for c in CATEGORIES:
        Theme.objects.update_or_create(slug=c.slug, defaults={"name": c.name, "group": c.group})


class Migration(migrations.Migration):
    dependencies = [("dreams", "0004_themes")]
    operations = [migrations.RunPython(seed, migrations.RunPython.noop)]
