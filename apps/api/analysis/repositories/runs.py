"""Writes to `runs` (the run log)."""

from analysis.events import JobEvent
from analysis.models import Run


class RunRepository:
    """The only place that touches the `runs` table."""

    def add_for_job(self, event: JobEvent) -> Run:
        """Insert the log row of one ended job (idempotent: one row per job)."""
        run, _ = Run.objects.get_or_create(
            job_id=event.job_id,
            defaults={
                'analysis': event.analysis,
                'status': Run.Status.DONE if event.status == 'done' else Run.Status.ERROR,
                'error_message': event.error_message[:2000],
                'duration_ms': event.duration_ms,
                'model_id': event.model_id,
                'backend': event.backend,
                'rows': event.stats.get('rows'),
                'columns': event.stats.get('columns'),
                'file_size': event.stats.get('file_size'),
            },
        )
        return run
