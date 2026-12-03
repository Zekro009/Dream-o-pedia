from django.db import migrations

from dreams.models import EMOTIONS


def seed(apps, schema_editor):
    Emotion = apps.get_model("dreams", "Emotion")
    for code, label in EMOTIONS:
        Emotion.objects.update_or_create(code=code, defaults={"label": label})


def unseed(apps, schema_editor):
    apps.get_model("dreams", "Emotion").objects.all().delete()


class Migration(migrations.Migration):
    dependencies = [("dreams", "0001_initial")]
    operations = [migrations.RunPython(seed, unseed)]
