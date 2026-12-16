"""Reads and writes of `jobs`."""

import uuid
from datetime import datetime
from typing import Any

from analysis import job_state
from analysis.models import Job


class JobRepository:
    """The only place that touches the `jobs` table."""

    def create(self, *, analysis: str, owner_id: uuid.UUID | None = None, **fields: Any) -> Job:
        """Insert a new queued job."""
        return Job.objects.create(analysis=analysis, owner_id=owner_id, **fields)

    def get(self, job_id: uuid.UUID) -> Job | None:
        """Return one job, or None."""
        return Job.objects.filter(pk=job_id).first()

    def get_for_update(self, job_id: uuid.UUID) -> Job:
        """Lock one job row until the end of the current transaction."""
        return Job.objects.select_for_update().get(pk=job_id)

    def save(self, job: Job, fields: list[str]) -> None:
        """Write only the given columns."""
        job.save(update_fields=fields)

    def unfinished_before(self, cutoff: datetime, limit: int = 500) -> list[uuid.UUID]:
        """Ids of jobs not yet done/error/cancelled that were created before `cutoff`."""
        rows = (
            Job.objects.filter(created_at__lt=cutoff)
            .exclude(status__in=job_state.TERMINAL)
            .order_by('created_at')
            .values_list('id', flat=True)[:limit]
        )
        return list(rows)
