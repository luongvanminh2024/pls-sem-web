"""Reads and writes of `jobs`."""

import uuid
from typing import Any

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
