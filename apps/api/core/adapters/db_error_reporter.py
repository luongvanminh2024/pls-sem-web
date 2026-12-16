"""DbErrorReporter: writes errors to the `app_errors` table (admin screen A4)."""

import logging
import uuid
from typing import Any

from core.ports import ErrorReporter
from core.repositories.app_errors import AppErrorRepository

logger = logging.getLogger(__name__)


def _uuid(value: str | None) -> uuid.UUID | None:
    try:
        return uuid.UUID(value) if value else None
    except ValueError:
        return None


class DbErrorReporter(ErrorReporter):
    """ErrorReporter backed by `app_errors`. Never raises: a broken log must not break a request."""

    def __init__(self, repo: AppErrorRepository | None = None) -> None:
        self.repo = repo or AppErrorRepository()

    def report(  # noqa: PLR0913
        self,
        *,
        source: str,
        code: str,
        message: str = '',
        job_id: str | None = None,
        user_id: str | None = None,
        context: dict[str, Any] | None = None,
    ) -> None:
        """Insert one row; log instead of failing."""
        try:
            self.repo.add(
                source=source,
                code=code,
                message=message,
                job_id=_uuid(job_id),
                user_id=_uuid(user_id),
                context=context or {},
            )
        except Exception:
            logger.exception('could not write app_errors row (%s/%s)', source, code)
