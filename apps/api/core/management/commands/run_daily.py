"""`python manage.py run_daily`: the daily housekeeping without Vercel (host cron, manual runs)."""

from typing import Any

from django.core.management.base import BaseCommand

from core.services.cron import run_daily


class Command(BaseCommand):
    """Run core.services.cron.run_daily once and print its summary."""

    help = 'Wake the database and settle abandoned jobs (also run daily by Vercel Cron)'

    def handle(self, *args: Any, **options: Any) -> None:
        """Run and report."""
        self.stdout.write(str(run_daily()))
