"""Health checks of the server's own dependencies."""

from typing import Literal

from core.repositories.health import database_answers

CheckResult = Literal['ok', 'error']


def check_health() -> dict[str, CheckResult]:
    """Run each dependency check; never raise."""
    return {'database': 'ok' if database_answers() else 'error'}
