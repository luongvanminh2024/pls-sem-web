"""GET /api/health: is the application server alive, and can it reach its database?

Storage and R checks join in D0.11, once their adapters exist.
"""

from typing import Literal

from django.http import HttpRequest
from ninja import Router, Schema

from core.services.health import check_health
from core.version import API_VERSION

router = Router(tags=['health'])


class HealthOut(Schema):
    """Health report."""

    status: Literal['ok', 'degraded']
    version: str
    checks: dict[str, Literal['ok', 'error']]


@router.get('/health', response={200: HealthOut, 503: HealthOut}, auth=None)
def health(request: HttpRequest) -> tuple[int, HealthOut]:
    """Report whether the server and its dependencies answer."""
    checks = check_health()
    ok = all(value == 'ok' for value in checks.values())
    report = HealthOut(status='ok' if ok else 'degraded', version=API_VERSION, checks=checks)
    return (200 if ok else 503), report
