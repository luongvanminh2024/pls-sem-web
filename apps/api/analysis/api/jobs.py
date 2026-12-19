"""/api/v1/jobs: create a job, run it, follow it, fetch its result (dev/plan.md section 2.1).

Temporary in D0: only the built-in `mobi` sample, no login required. Real models and data
arrive with D1-D3; permissions ("who may see what") with D5-D6.
"""

import uuid
from typing import Any, Literal

from django.http import HttpRequest
from ninja import Router, Schema
from ninja.errors import HttpError

from analysis.services.runner import JobInputError, JobNotFoundError, JobRunner, JobView
from core.api.errors import ApiProblemError

router = Router(tags=['jobs'])


class JobCreateIn(Schema):
    """What to run: a built-in sample model, or the user's drawing on an upload or a sample."""

    analysis: Literal['pls'] = 'pls'
    sample: Literal['mobi'] | None = None
    model: dict[str, Any] | None = None  # model.schema.json "model"; R checks it in full
    run_settings: dict[str, Any] | None = None
    upload_id: uuid.UUID | None = None


class JobOut(Schema):
    """A job as the web app sees it."""

    job_id: uuid.UUID
    status: Literal['queued', 'dispatched', 'running', 'done', 'error', 'cancelled']
    progress: int
    backend: str
    error_code: str
    notice: str


class ResultLinkOut(Schema):
    """Where to download result.json (short-lived link)."""

    url: str


def _out(view: JobView) -> JobOut:
    return JobOut(
        job_id=view.job_id,
        status=view.status,  # type: ignore[arg-type]
        progress=view.progress,
        backend=view.backend,
        error_code=view.error_code,
        notice=view.notice,
    )


def _call(fn, job_id: uuid.UUID):  # type: ignore[no-untyped-def]
    try:
        return fn(job_id)
    except JobNotFoundError as err:
        raise HttpError(404, 'job not found') from err


@router.post('', response={201: JobOut})
def create_job(request: HttpRequest, payload: JobCreateIn) -> tuple[int, JobOut]:
    """Record a queued job. The answer comes at once; running is a separate call."""
    runner = JobRunner()
    if payload.model is None:
        if payload.sample is None:
            raise ApiProblemError(422, 'no_data')
        job = runner.create_sample_job(payload.sample)
        return 201, _out(runner.view(job))
    try:
        job = runner.create_model_job(
            model=payload.model,
            run_settings=payload.run_settings,
            sample=payload.sample,
            upload_id=payload.upload_id,
        )
    except JobInputError as err:
        status = 404 if err.code == 'upload_not_found' else 422
        raise ApiProblemError(status, err.code) from err
    return 201, _out(runner.view(job))


@router.post('/{job_id}/run', response=JobOut)
def run_job(request: HttpRequest, job_id: uuid.UUID) -> JobOut:
    """Hand a queued job to R and wait for the answer; any other state is returned unchanged."""
    return _out(_call(JobRunner().dispatch, job_id))


@router.get('/{job_id}', response=JobOut)
def get_job(request: HttpRequest, job_id: uuid.UUID) -> JobOut:
    """Current status; reads progress.json while R is working."""
    return _out(_call(JobRunner().refresh, job_id))


@router.get('/{job_id}/result', response=ResultLinkOut)
def get_result(request: HttpRequest, job_id: uuid.UUID) -> ResultLinkOut:
    """Short-lived link to result.json once the job is done."""
    url = _call(JobRunner().result_link, job_id)
    if url is None:
        raise HttpError(409, 'job is not done')
    return ResultLinkOut(url=url)
