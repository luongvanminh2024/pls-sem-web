"""Job life cycle: every status change goes through JobService.move()."""

import uuid
from typing import Any

from django.db import transaction
from django.utils import timezone

from analysis import job_state
from analysis.events import JobEvent, job_failed, job_finished
from analysis.models import Job
from analysis.repositories.jobs import JobRepository


class JobService:
    """Creates jobs and moves them between states, then announces the outcome."""

    def __init__(self, repo: JobRepository | None = None) -> None:
        self.repo = repo or JobRepository()

    def create(self, *, analysis: str, owner_id: uuid.UUID | None = None, **fields: Any) -> Job:
        """Record a new job in state `queued`."""
        return self.repo.create(analysis=analysis, owner_id=owner_id, **fields)

    def move(  # noqa: PLR0913
        self,
        job_id: uuid.UUID,
        target: str,
        *,
        progress: int | None = None,
        backend: str | None = None,
        error_code: str = '',
        error_message: str = '',
        error_source: str = 'r',
        result_sha256: str = '',
        stats: dict[str, Any] | None = None,
    ) -> Job:
        """Change a job's status if the state machine allows it.

        Raises job_state.InvalidTransitionError or job_state.DispatchLimitError otherwise.
        Events are sent only after the change is committed.
        """
        with transaction.atomic():
            job = self.repo.get_for_update(job_id)
            job_state.check_transition(job.status, target, job.dispatch_attempts)
            now = timezone.now()
            changed = ['status']
            job.status = target
            if target == job_state.DISPATCHED:
                job.dispatch_attempts += 1
                changed.append('dispatch_attempts')
                if backend:
                    job.backend = backend
                    changed.append('backend')
            if target == job_state.RUNNING and job.started_at is None:
                job.started_at = now
                changed.append('started_at')
            if progress is not None:
                job.progress = max(0, min(100, progress))
                job.last_seen_at = now
                changed += ['progress', 'last_seen_at']
            if target == job_state.DONE:
                job.progress = 100
                job.result_sha256 = result_sha256
                changed += ['progress', 'result_sha256']
            if target == job_state.ERROR:
                job.error_code = error_code or 'unknown'
                changed.append('error_code')
            if target in job_state.TERMINAL:
                job.finished_at = now
                changed.append('finished_at')
            self.repo.save(job, sorted(set(changed)))
            if target in {job_state.DONE, job_state.ERROR}:
                event = self._event(job, error_message, error_source, stats or {})
                signal = job_finished if target == job_state.DONE else job_failed
                transaction.on_commit(lambda: signal.send(sender=JobService, event=event))
        return job

    @staticmethod
    def _event(job: Job, error_message: str, error_source: str, stats: dict[str, Any]) -> JobEvent:
        started = job.started_at or job.created_at
        duration = (
            int((job.finished_at - started).total_seconds() * 1000) if job.finished_at else None
        )
        return JobEvent(
            job_id=job.id,
            analysis=job.analysis,
            status=job.status,
            owner_id=job.owner_id,
            model_id=job.model_id,
            backend=job.backend,
            duration_ms=duration,
            error_code=job.error_code,
            error_message=error_message,
            error_source=error_source,
            stats=stats,
        )
