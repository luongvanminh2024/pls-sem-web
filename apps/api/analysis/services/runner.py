"""Runs jobs end to end (dev/plan.md section 2.1): create, hand to R, follow progress.json, finish.

R never calls Django. Django learns about a job from R's answer to /v1/run or, whichever comes
first, from progress.json in storage; both paths end in the same `_finish`.
"""

import hashlib
import logging
import os
import uuid
from dataclasses import dataclass
from datetime import datetime, timedelta
from typing import Any

from django.utils import timezone

from analysis import job_state
from analysis.models import Job
from analysis.repositories.jobs import JobRepository
from analysis.services.job_request import (
    build_job_request,
    load_sample,
    progress_key,
    result_key,
)
from analysis.services.jobs import JobService
from core import container
from core.ports import (
    ComputeBusyError,
    ComputeRejectedError,
    ComputeTimeoutError,
    ComputeUnavailableError,
    ObjectStorage,
)

logger = logging.getLogger(__name__)

# progress.json unchanged this long while dispatched/running = R is gone (JOB_STALE_S to override)
STALE_AFTER_S = int(os.environ.get('JOB_STALE_S') or 120)
RESULT_LINK_TTL_S = 600


class JobNotFoundError(Exception):
    """No job with this id."""


@dataclass(frozen=True)
class JobView:
    """What the web app sees of a job."""

    job_id: uuid.UUID
    status: str
    progress: int
    backend: str
    error_code: str
    notice: str  # '' | engine_starting | engine_busy | resending


class JobRunner:
    """Application service behind /api/v1/jobs."""

    def __init__(self, jobs: JobService | None = None, repo: JobRepository | None = None) -> None:
        self.jobs = jobs or JobService()
        self.repo = repo or JobRepository()

    @property
    def storage(self) -> ObjectStorage:
        return container.get_storage()

    # ----- create -----
    def create_sample_job(self, sample: str, owner_id: uuid.UUID | None = None) -> Job:
        """A queued job on a built-in sample (the temporary "Run mobi sample" button)."""
        load_sample(sample)  # fails early on an unknown sample
        return self.jobs.create(analysis='pls', owner_id=owner_id, input_path=f'sample:{sample}')

    def _get(self, job_id: uuid.UUID) -> Job:
        job = self.repo.get(job_id)
        if job is None:
            raise JobNotFoundError(str(job_id))
        return job

    # ----- dispatch -----
    def dispatch(self, job_id: uuid.UUID) -> JobView:  # noqa: PLR0911 (one exit per R outcome)
        """Hand a queued job to R and wait for its answer (up to the run timeout).

        Only a queued job is sent; any other state is returned as is, so a double click or a
        retried request never runs the job twice.
        """
        job = self._get(job_id)
        if job.status != job_state.QUEUED:
            return self.view(job)
        sample = load_sample(job.input_path.removeprefix('sample:'))
        request = build_job_request(
            job,
            model=sample['model'],
            run_settings=sample['run_settings'],
            input_spec=sample['input'],
            storage=self.storage,
        )

        def on_attempt(backend: str) -> None:
            # Raises InvalidTransitionError if another request dispatched it first: R is not called.
            self.jobs.move(job_id, job_state.DISPATCHED, backend=backend)

        try:
            status = container.get_compute().run(request, on_attempt)
        except (job_state.InvalidTransitionError, job_state.DispatchLimitError):
            return self.view(self._get(job_id))
        except ComputeUnavailableError:
            return self.view(self._get(job_id), notice='engine_starting')
        except ComputeBusyError:
            return self.view(self._get(job_id), notice='engine_busy')
        except ComputeTimeoutError:
            return self.view(
                self._get(job_id)
            )  # R may still be working; polling follows progress.json
        except ComputeRejectedError as err:
            if err.status == 409:  # R: this job_id is already running there
                return self.view(self._get(job_id))
            self._finish(job_id, {'status': 'error', 'error': {'code': 'engine_rejected'}}, 'api')
            return self.view(self._get(job_id))
        self._finish(job_id, status, 'r')
        return self.view(self._get(job_id))

    # ----- follow -----
    def refresh(self, job_id: uuid.UUID) -> JobView:
        """Bring a running job up to date from progress.json (called by the web app's polling)."""
        job = self._get(job_id)
        if job.status not in {job_state.DISPATCHED, job_state.RUNNING}:
            return self.view(job)
        try:
            progress = self.storage.read_json(progress_key(job.id))
        except (OSError, ValueError):
            logger.warning('job %s: progress.json unreadable', job.id)
            progress = None
        if progress and progress.get('status') in {'done', 'error'}:
            self._finish(job.id, progress, 'r')
            return self.view(self._get(job.id))
        now = timezone.now()
        if progress and progress.get('status') == 'running':
            pct = int(progress.get('progress') or 0)
            changed = pct != job.progress or job.last_seen_at is None
            if job.status == job_state.DISPATCHED:
                job = self.jobs.move(job.id, job_state.RUNNING, progress=pct)
            elif changed:
                job.progress = pct
                job.last_seen_at = now
                self.repo.save(job, ['progress', 'last_seen_at'])
        if self._is_stale(job, now):
            return self._resend_or_fail(job)
        return self.view(job)

    @staticmethod
    def _is_stale(job: Job, now: datetime) -> bool:
        last = job.last_seen_at or job.started_at or job.created_at
        return now - last > timedelta(seconds=STALE_AFTER_S)

    def _resend_or_fail(self, job: Job) -> JobView:
        """R went quiet: put the job back in the queue, or give up after MAX_DISPATCHES sends."""
        if job.dispatch_attempts >= job_state.MAX_DISPATCHES:
            self.jobs.move(
                job.id,
                job_state.ERROR,
                error_code='r_not_responding',
                error_message=f'no progress after {job.dispatch_attempts} sends',
                error_source='api',
            )
            return self.view(self._get(job.id))
        logger.warning('job %s: R went quiet, queueing again', job.id)
        job = self.jobs.move(job.id, job_state.QUEUED)
        return self.view(job, notice='resending')

    # ----- finish -----
    def _finish(self, job_id: uuid.UUID, status: dict[str, Any], source: str) -> None:
        """Record R's final status once (R's answer and progress.json may both report it)."""
        job = self._get(job_id)
        if job.status in job_state.TERMINAL:
            return
        try:
            if status.get('status') == 'done':
                expected = str(status.get('sha256') or '')
                body = self.storage.read_bytes(result_key(job.id))
                actual = hashlib.sha256(body).hexdigest() if body is not None else ''
                if not expected or actual != expected:
                    self.jobs.move(
                        job.id,
                        job_state.ERROR,
                        error_code='result_checksum_mismatch',
                        error_message='result.json missing or altered',
                        error_source='api',
                    )
                    return
                self.jobs.move(job.id, job_state.DONE, result_sha256=actual)
                return
            error = status.get('error') or {}
            self.jobs.move(
                job.id,
                job_state.ERROR,
                error_code=str(error.get('code') or 'unknown'),
                error_message=str(error.get('message') or ''),
                error_source=source,
            )
        except job_state.InvalidTransitionError:
            logger.info('job %s already finished elsewhere', job_id)

    # ----- abandoned jobs (daily cron, D0.16) -----
    def settle_abandoned(self, job_id: uuid.UUID) -> str:
        """Close a job nobody follows any more: R's last word if it left one, else `abandoned`.

        Returns the job's status afterwards. Never sends the job to R again.
        """
        job = self._get(job_id)
        if job.status in job_state.TERMINAL:
            return job.status
        if job.status in {job_state.DISPATCHED, job_state.RUNNING}:
            try:
                progress = self.storage.read_json(progress_key(job.id))
            except (OSError, ValueError):
                progress = None
            if progress and progress.get('status') in {'done', 'error'}:
                self._finish(job.id, progress, 'r')
                return self._get(job.id).status
        try:
            self.jobs.move(
                job.id,
                job_state.ERROR,
                error_code='abandoned',
                error_message=f'left {job.status} with nobody following it',
                error_source='api',
            )
        except job_state.InvalidTransitionError:
            logger.info('job %s finished while being settled', job.id)
        return self._get(job.id).status

    # ----- result -----
    def result_link(self, job_id: uuid.UUID) -> str | None:
        """Short-lived download link of result.json for a finished job, else None."""
        job = self._get(job_id)
        if job.status != job_state.DONE:
            return None
        return self.storage.presign_get(result_key(job.id), RESULT_LINK_TTL_S, public=True)

    def get_view(self, job_id: uuid.UUID) -> JobView:
        """Current view without touching storage."""
        return self.view(self._get(job_id))

    @staticmethod
    def view(job: Job, notice: str = '') -> JobView:
        """Shape a job for the API."""
        return JobView(
            job_id=job.id,
            status=job.status,
            progress=job.progress,
            backend=job.backend,
            error_code=job.error_code,
            notice=notice,
        )
