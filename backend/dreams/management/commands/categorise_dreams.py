from django.core.management.base import BaseCommand

from dreams.models import Dream
from dreams.themes import apply_themes, sync_themes


class Command(BaseCommand):
    help = "Detect themes for every dream (run after changing the classifier)."

    def handle(self, *args, **options):
        sync_themes()
        count = 0
        for dream in Dream.objects.iterator():
            apply_themes(dream)
            count += 1
        self.stdout.write(self.style.SUCCESS(f"Categorised {count} dreams."))
