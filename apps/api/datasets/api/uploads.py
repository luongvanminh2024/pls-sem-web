"""/api/v1/uploads: send a data file to storage, then have R read it (dev/plan.md section 2.2).

No login yet (accounts arrive with D5-D6); the upload id is a long random value.
"""

import uuid
from typing import Annotated, Any, Literal

from django.http import HttpRequest
from ninja import Field, Router, Schema

from datasets.services.uploads import UploadService, UploadView

router = Router(tags=['uploads'])


class UploadStartIn(Schema):
    """The file the browser is about to send."""

    filename: str = Field(min_length=1, max_length=500)
    size_bytes: int = Field(ge=0)


class LinkIn(Schema):
    """A shared Google Sheet or OneDrive/SharePoint Excel link."""

    url: str = Field(min_length=1, max_length=2000)


ROW_ID = r'^n?[1-9][0-9]*$'
RowId = Annotated[str, Field(pattern=ROW_ID, max_length=12)]
ColName = Annotated[str, Field(min_length=1, max_length=500)]


class SetOp(Schema):
    """Put a number (or empty) into one cell."""

    op: Literal['set']
    row: RowId
    col: ColName
    value: float | None


class DeleteRowsOp(Schema):
    """Delete rows by id."""

    op: Literal['delete_rows']
    rows: list[RowId] = Field(min_length=1, max_length=100000)


class AddRowOp(Schema):
    """Add a row at the end (ids n1, n2... never clash with rows of the file)."""

    op: Literal['add_row']
    row: Annotated[str, Field(pattern=r'^n[1-9][0-9]*$', max_length=12)]
    values: dict[ColName, float | None]


class DeleteColsOp(Schema):
    """Delete columns by name."""

    op: Literal['delete_cols']
    cols: list[ColName] = Field(min_length=1, max_length=5000)


class Rename(Schema):
    """One column's new name (a variable code such as CUSA1)."""

    from_: ColName = Field(alias='from')
    to: Annotated[str, Field(pattern=r'^[A-Za-z][A-Za-z0-9_]{0,29}$')]


class RenameOp(Schema):
    """Rename columns by their current name (step 1.13)."""

    op: Literal['rename']
    renames: list[Rename] = Field(min_length=1, max_length=5000)


EditOp = Annotated[
    SetOp | DeleteRowsOp | AddRowOp | DeleteColsOp | RenameOp, Field(discriminator='op')
]


class EditsIn(Schema):
    """The user's edits (data.schema.json `edits`), applied by R in order."""

    ops: list[EditOp] = Field(max_length=20000)
    hidden: list[ColName] = Field(default_factory=list, max_length=5000)


class ColumnOut(Schema):
    """One column of the table R read."""

    name: str
    type: Literal['numeric', 'text']


class UploadOut(Schema):
    """An upload as the web app sees it.

    `put_url` (only right after starting): PUT the file there. `data_url` (only when ready):
    GET the whole table as read from the file (data.schema.json, data_table). After edits are
    saved: `prepared_url` (the edited table), `csv_url` / `xlsx_url` (exports).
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
    n_imputed: int | None
    source_url: str
    edits: dict[str, Any]
    prepared: dict[str, Any]
    prepared_url: str
    csv_url: str
    xlsx_url: str


def _out(view: UploadView) -> UploadOut:
    return UploadOut(**view.__dict__)


@router.post('', response={201: UploadOut})
def start_upload(request: HttpRequest, payload: UploadStartIn) -> tuple[int, UploadOut]:
    """Check name and size, and return a short-lived link to send the file to."""
    return 201, _out(UploadService().start(payload.filename, payload.size_bytes))


@router.post('/from-link', response={201: UploadOut})
def upload_from_link(request: HttpRequest, payload: LinkIn) -> tuple[int, UploadOut]:
    """Fetch a shared sheet into storage; then call /complete as for a file."""
    return 201, _out(UploadService().from_link(payload.url))


@router.post('/{upload_id}/refresh', response=UploadOut)
def refresh_upload(request: HttpRequest, upload_id: uuid.UUID) -> UploadOut:
    """Fetch the sheet again from its link (new answers), keeping the saved edits."""
    return _out(UploadService().refresh(upload_id))


@router.post('/{upload_id}/complete', response=UploadOut)
def complete_upload(request: HttpRequest, upload_id: uuid.UUID) -> UploadOut:
    """The file is in storage: R reads it; the answer carries the table summary."""
    return _out(UploadService().complete(upload_id))


@router.get('/{upload_id}', response=UploadOut)
def get_upload(request: HttpRequest, upload_id: uuid.UUID) -> UploadOut:
    """Current state, with a fresh link to the table once it is ready."""
    return _out(UploadService().get(upload_id))


@router.put('/{upload_id}/edits', response=UploadOut)
def save_edits(request: HttpRequest, upload_id: uuid.UUID, payload: EditsIn) -> UploadOut:
    """Store the edits; R applies them and writes the edited table and its CSV/XLSX."""
    return _out(UploadService().save_edits(upload_id, payload.model_dump(by_alias=True)))
