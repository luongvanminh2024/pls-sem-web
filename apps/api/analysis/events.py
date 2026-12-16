"""Internal events of the job life cycle (Observer, dev/plan.md section 7a).

The state machine sends them after the status change is committed; independent handlers
listen (analysis.handlers). Adding a reaction = adding a handler, never editing the service.
"""

import uuid
from dataclasses import dataclass, field
from typing import Any

from django.dispatch import Signal


@dataclass(frozen=True)
class JobEvent:
    """What handlers learn about a job that just ended. Never contains survey data."""

    job_id: uuid.UUID
    analysis: str
    status: str
    owner_id: uuid.UUID | None
    model_id: uuid.UUID | None
    backend: str
    duration_ms: int | None
    error_code: str = ''
    error_message: str = ''
    error_source: str = 'r'
    stats: dict[str, Any] = field(default_factory=dict)  # rows, columns, file_size when known


# Each sends `event=JobEvent(...)`.
job_finished = Signal()
job_failed = Signal()
