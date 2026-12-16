"""Daily housekeeping (step D0.16), run by Vercel Cron or `manage.py run_daily` on the host.

1. Wakes the database (Supabase pauses free projects after a week without queries).
2. Settles jobs left unfinished for more than ABANDON_AFTER_S: records R's final status if
   progress.json has one, otherwise marks them `error` with code `abandoned`.
3. Writes one `info` line in app_errors (code `cron_daily`) so the admin can see it ran.
"""

import logging
import time
from datetime import timedelta
from typing import Any

from django.db import connection
from django.utils import timezone

from analysis.repositories.jobs import JobRepository
from analysis.services.runner import JobRunner
from core.repositories.app_errors import AppErrorRepository

logger = logging.getLogger(__name__)

ABANDON_AFTER_S = 3600  # jobs run at most a few minutes; one hour later nobody is waiting


def run_daily(
    *,
    runner: JobRunner | None = None,
    repo: JobRepository | None = None,
    errors: AppErrorRepository | None = None,
) -> dict[str, Any]:
    """Run the daily tasks and return a summary (also stored in the cron_daily row)."""
    started = time.monotonic()
    with connection.cursor() as cur:
        cur.execute('SELECT 1')
    runner = runner or JobRunner()
    cutoff = timezone.now() - timedelta(seconds=ABANDON_AFTER_S)
    outcomes: dict[str, int] = {}
    failed = 0
    for job_id in (repo or JobRepository()).unfinished_before(cutoff):
        try:
            status = runner.settle_abandoned(job_id)
        except Exception:
            logger.exception('cron: could not settle job %s', job_id)
            failed += 1
            continue
        outcomes[status] = outcomes.get(status, 0) + 1
    summary: dict[str, Any] = {
        'level': 'info',
        'settled': outcomes,
        'failed': failed,
        'duration_ms': int((time.monotonic() - started) * 1000),
    }
    settled = sum(outcomes.values())
    (errors or AppErrorRepository()).add(
        source='api',
        code='cron_daily',
        message=f'daily run: {settled} abandoned job(s) settled, {failed} failed',
        context=summary,
    )
    return summary
