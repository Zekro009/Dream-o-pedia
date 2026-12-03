import os

from django.contrib.auth.models import User
from django.core.management.base import BaseCommand


class Command(BaseCommand):
    help = (
        "Create the admin (superuser) account from DJANGO_ADMIN_USERNAME, "
        "DJANGO_ADMIN_EMAIL and DJANGO_ADMIN_PASSWORD if it doesn't exist yet. "
        "Safe to run on every deploy."
    )

    def handle(self, *args, **options):
        username = os.getenv("DJANGO_ADMIN_USERNAME")
        password = os.getenv("DJANGO_ADMIN_PASSWORD")
        email = os.getenv("DJANGO_ADMIN_EMAIL", "")
        if not username or not password:
            self.stdout.write("DJANGO_ADMIN_USERNAME/PASSWORD not set; skipping admin creation.")
            return
        if User.objects.filter(username=username).exists():
            self.stdout.write(f"Admin '{username}' already exists.")
            return
        User.objects.create_superuser(username=username, email=email, password=password)
        self.stdout.write(self.style.SUCCESS(f"Created admin '{username}'."))
