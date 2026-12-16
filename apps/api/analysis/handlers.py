"""Listeners of the job events. Each does one thing and never breaks the others."""

import logging
from typing import Any

from analysis.events import JobEvent, job_failed, job_finished
from analysis.repositories.runs import RunRepository
from core.repositories.app_errors import AppErrorRepository

logger = logging.getLogger(__name__)


def record_run(event: JobEvent, **_: Any) -> None:
    """Add one `runs` row (sizes and timings only) for every ended job."""
    try:
        RunRepository().add_for_job(event)
    except Exception:
        logger.exception('could not record run for job %s', event.job_id)


def record_app_error(event: JobEvent, **_: Any) -> None:
    """Add one `app_errors` row for a failed job."""
    try:
        AppErrorRepository().add(
            source=event.error_source,
            code=event.error_code or 'unknown',
            message=event.error_message,
            job_id=event.job_id,
            user_id=event.owner_id,
            context={'analysis': event.analysis, 'backend': event.backend},
        )
    except Exception:
        logger.exception('could not record app error for job %s', event.job_id)


def connect() -> None:
    """Register the handlers (called once from AnalysisConfig.ready)."""
    job_finished.connect(record_run, dispatch_uid='analysis.record_run.finished')
    job_failed.connect(record_run, dispatch_uid='analysis.record_run.failed')
    job_failed.connect(record_app_error, dispatch_uid='analysis.record_app_error')
