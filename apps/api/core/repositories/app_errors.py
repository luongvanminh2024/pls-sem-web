"""Writes to `app_errors`."""

import uuid
from typing import Any

from core.models import AppError


class AppErrorRepository:
    """The only place that touches the `app_errors` table."""

    def add(  # noqa: PLR0913
        self,
        *,
        source: str,
        code: str,
        message: str = '',
        job_id: uuid.UUID | None = None,
        user_id: uuid.UUID | None = None,
        context: dict[str, Any] | None = None,
    ) -> AppError:
        """Insert one error row."""
        return AppError.objects.create(
            source=source,
            code=code,
            message=message[:2000],
            job_id=job_id,
            user_id=user_id,
            context=context or {},
        )

    def count_for_job(self, job_id: uuid.UUID) -> int:
        """Number of error rows linked to a job."""
        return AppError.objects.filter(job_id=job_id).count()
