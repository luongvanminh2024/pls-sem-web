"""GET /api/v1/cron/daily: called once a day by Vercel Cron (step D0.16).

Vercel sends `Authorization: Bearer <CRON_SECRET>` (the CRON_SECRET environment variable of the
project). Without that secret configured the endpoint refuses every call.
"""

import hmac

from django.conf import settings
from django.http import HttpRequest
from ninja import Router, Schema
from ninja.errors import HttpError

from core.services.cron import run_daily

router = Router(tags=['cron'])


class CronOut(Schema):
    """Summary of the daily run."""

    settled: dict[str, int]
    failed: int
    duration_ms: int


@router.get('/daily', response=CronOut, include_in_schema=False)
def daily(request: HttpRequest) -> dict[str, object]:
    """Run the daily housekeeping once."""
    secret = settings.CRON_SECRET
    if not secret:
        raise HttpError(503, 'cron_not_configured')
    sent = request.headers.get('Authorization', '')
    if not hmac.compare_digest(sent.encode(), f'Bearer {secret}'.encode()):
        raise HttpError(401, 'unauthorized')
    return run_daily()
