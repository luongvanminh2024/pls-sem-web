"""/api/v1/uploads: send a data file to storage, then have R read it (dev/plan.md section 2.2).

No login yet (accounts arrive with D5-D6); the upload id is a long random value.
"""

import uuid
from typing import Literal

from django.http import HttpRequest
from ninja import Field, Router, Schema

from datasets.services.uploads import UploadService, UploadView

router = Router(tags=['uploads'])


class UploadStartIn(Schema):
    """The file the browser is about to send."""

    filename: str = Field(min_length=1, max_length=500)
    size_bytes: int = Field(ge=0)


class ColumnOut(Schema):
    """One column of the table R read."""

    name: str
    type: Literal['numeric', 'text']


class UploadOut(Schema):
    """An upload as the web app sees it.

    `put_url` (only right after starting): PUT the file there. `data_url` (only when ready):
    GET the whole table (data.schema.json, data_table).
    """

    upload_id: uuid.UUID
    filename: str
    file_format: Literal['csv', 'xlsx', 'sav']
    size_bytes: int
    status: Literal['pending', 'ready', 'error']
    error_code: str
    n_rows: int | None
    n_cols: int | None
    columns: list[ColumnOut]
    put_url: str
    data_url: str


def _out(view: UploadView) -> UploadOut:
    return UploadOut(**view.__dict__)


@router.post('', response={201: UploadOut})
def start_upload(request: HttpRequest, payload: UploadStartIn) -> tuple[int, UploadOut]:
    """Check name and size, and return a short-lived link to send the file to."""
    return 201, _out(UploadService().start(payload.filename, payload.size_bytes))


@router.post('/{upload_id}/complete', response=UploadOut)
def complete_upload(request: HttpRequest, upload_id: uuid.UUID) -> UploadOut:
    """The file is in storage: R reads it; the answer carries the table summary."""
    return _out(UploadService().complete(upload_id))


@router.get('/{upload_id}', response=UploadOut)
def get_upload(request: HttpRequest, upload_id: uuid.UUID) -> UploadOut:
    """Current state, with a fresh link to the table once it is ready."""
    return _out(UploadService().get(upload_id))
