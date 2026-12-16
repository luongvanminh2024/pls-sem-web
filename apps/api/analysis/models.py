"""Tables of the analysis module: `jobs` and `runs` (dev/plan.md section 8)."""

import uuid

from django.db import models

from accounts.models import Profile


class Job(models.Model):
    """One computation request. The database is the source of truth for its state.

    Status changes go only through analysis.services.jobs.JobService (rules in job_state.py).
    `id` is also the de-duplication key sent to R.
    """

    class Status(models.TextChoices):
        QUEUED = 'queued'
        DISPATCHED = 'dispatched'
        RUNNING = 'running'
        DONE = 'done'
        ERROR = 'error'
        CANCELLED = 'cancelled'

    class Backend(models.TextChoices):
        VERCEL = 'vercel'
        RENDER = 'render'
        LOCAL = 'local'

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    analysis = models.CharField(max_length=32)  # registry name, e.g. "pls"
    status = models.CharField(max_length=12, choices=Status, default=Status.QUEUED, db_index=True)
    progress = models.PositiveSmallIntegerField(default=0)
    model_id = models.UUIDField(null=True, blank=True)  # becomes a link to `models` in D5
    owner = models.ForeignKey(
        Profile, null=True, blank=True, on_delete=models.SET_NULL, related_name='jobs'
    )  # empty = anonymous
    input_path = models.CharField(max_length=500, blank=True)
    result_path = models.CharField(max_length=500, blank=True)
    result_sha256 = models.CharField(max_length=64, blank=True)
    dispatch_attempts = models.PositiveSmallIntegerField(default=0)
    last_seen_at = models.DateTimeField(null=True, blank=True)  # last change seen in progress.json
    backend = models.CharField(max_length=10, choices=Backend, blank=True)
    error_code = models.CharField(max_length=64, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    started_at = models.DateTimeField(null=True, blank=True)
    finished_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = 'jobs'
        constraints = [
            models.CheckConstraint(
                condition=models.Q(progress__lte=100), name='jobs_progress_at_most_100'
            ),
        ]

    def __str__(self) -> str:
        return f'{self.analysis}:{self.id}:{self.status}'


class Run(models.Model):
    """Run log: one row per finished job. Never holds survey data, only sizes and timings."""

    class Status(models.TextChoices):
        DONE = 'done'
        ERROR = 'error'

    id = models.BigAutoField(primary_key=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    analysis = models.CharField(max_length=32)
    rows = models.PositiveIntegerField(null=True, blank=True)
    columns = models.PositiveIntegerField(null=True, blank=True)
    file_size = models.PositiveBigIntegerField(null=True, blank=True)
    duration_ms = models.PositiveIntegerField(null=True, blank=True)
    status = models.CharField(max_length=5, choices=Status)
    error_message = models.TextField(blank=True)
    model_id = models.UUIDField(null=True, blank=True)
    job_id = models.UUIDField(null=True, blank=True, unique=True)  # one log row per job
    backend = models.CharField(max_length=10, blank=True)

    class Meta:
        db_table = 'runs'

    def __str__(self) -> str:
        return f'{self.analysis}:{self.status}'
