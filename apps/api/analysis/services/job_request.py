"""Builds the job_request sent to R (packages/schemas/job.schema.json v2)."""

import json
from datetime import UTC, datetime
from functools import cache
from pathlib import Path
from typing import Any

from analysis.models import Job
from core.ports import ObjectStorage

SAMPLES_DIR = Path(__file__).resolve().parent.parent / 'samples'
LINK_TTL_S = 3600  # R may sit in a queue or run long on Render


@cache
def load_sample(name: str) -> dict[str, Any]:
    """A built-in sample (model + run settings + input), e.g. 'mobi'."""
    data: dict[str, Any] = json.loads((SAMPLES_DIR / f'{name}.json').read_text(encoding='utf-8'))
    return data


def progress_key(job_id: object) -> str:
    """Storage key of a job's progress.json."""
    return f'jobs/{job_id}/progress.json'


def spec_key(job_id: object) -> str:
    """Storage key of what a model job runs on (model, run settings, data source)."""
    return f'jobs/{job_id}/spec.json'


def result_key(job_id: object) -> str:
    """Storage key of a job's result.json."""
    return f'jobs/{job_id}/result.json'


def build_job_request(  # noqa: PLR0913
    job: Job,
    *,
    model: dict[str, Any],
    run_settings: dict[str, Any],
    input_spec: dict[str, Any],
    storage: ObjectStorage,
    limits: dict[str, Any] | None = None,
) -> dict[str, Any]:
    """The full request, with fresh links R writes progress and result to."""
    request: dict[str, Any] = {
        'message': 'job_request',
        'job_id': str(job.id),
        'analysis': job.analysis,
        'model': model,
        'run_settings': run_settings,
        'input': input_spec,
        'output': {
            'progress_url': storage.presign_put(progress_key(job.id), LINK_TTL_S),
            'result_url': storage.presign_put(result_key(job.id), LINK_TTL_S),
        },
        'created_at': datetime.now(UTC).strftime('%Y-%m-%dT%H:%M:%SZ'),
    }
    if limits:
        request['limits'] = limits
    return request
