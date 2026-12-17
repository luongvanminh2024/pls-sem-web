"""Uploading a data file (dev/plan.md section 2.2, docs/plan.md step 1.1).

1. `start`: check the name and size, record a pending upload, hand out a short-lived link that
   lets the browser PUT the file straight into storage (Vercel takes at most 4.5 MB per request,
   so files never pass through Django).
2. `complete`: confirm the file is there and not larger than allowed, then ask the R engine to
   read it. R writes the whole table to uploads/<id>/data.json; Django keeps only a summary
   (rows, columns, column names) and gives the browser a short-lived link to data.json.
3. `save_edits` (steps 1.4-1.7): store the user's edits and ask R to apply them to data.json.
   R writes prepared.json (the table models use) and export.csv / export.xlsx (empty numeric
   cells filled with the column mean). The file itself is never changed, so undo, restore and
   refreshing from a link keep working.
4. `from_link` / `refresh` (steps 1.9-1.11): Django fetches a shared Google Sheet or
   OneDrive/SharePoint Excel file into storage (core.adapters.public_links), then R reads it
   exactly like an uploaded file; refresh fetches again and re-applies the saved edits.
"""

import hashlib
import logging
import uuid
from dataclasses import dataclass, field
from pathlib import PurePosixPath
from typing import Any

from django.utils import timezone

from core.adapters.public_links import LinkFetchError, fetch_public_file
from core.api.errors import ApiProblemError
from core.container import get_compute, get_error_reporter, get_storage
from core.ports import (
    ComputeBusyError,
    ComputeError,
    ComputeRejectedError,
    ComputeTimeoutError,
    ComputeUnavailableError,
    ObjectStorage,
)
from core.services.settings import get_settings
from datasets.models import Upload
from datasets.repositories.uploads import UploadRepository
from datasets.services.links import GOOGLE, file_format_of_bytes, plan_download

logger = logging.getLogger(__name__)

PUT_LINK_S = 600  # the browser has 10 minutes to send the file
DATA_LINK_S = 600  # and to download the table R wrote
MB = 1024 * 1024
FORMATS = {'.csv': 'csv', '.xlsx': 'xlsx', '.sav': 'sav'}
CONTENT_TYPES = {
    'csv': 'text/csv',
    'xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
}
LINK_NAMES = {GOOGLE: 'Google Sheets'}  # file name shown for a sheet fetched from a link


@dataclass
class UploadView:
    """What the web app sees of an upload."""

    upload_id: uuid.UUID
    filename: str
    file_format: str
    size_bytes: int
    status: str
    error_code: str = ''
    n_rows: int | None = None
    n_cols: int | None = None
    columns: list[dict[str, str]] = field(default_factory=list)
    put_url: str = ''
    data_url: str = ''
    n_imputed: int | None = None
    source_url: str = ''
    edits: dict[str, Any] = field(default_factory=dict)
    prepared: dict[str, Any] = field(default_factory=dict)
    prepared_url: str = ''
    csv_url: str = ''
    xlsx_url: str = ''


def file_format_of(filename: str) -> str | None:
    """csv, xlsx or sav from the file name, or None for any other kind of file."""
    return FORMATS.get(PurePosixPath(filename.lower()).suffix)


class UploadService:
    """Business rules of uploads; the API layer only translates HTTP."""

    def __init__(
        self, repo: UploadRepository | None = None, storage: ObjectStorage | None = None
    ) -> None:
        self.repo = repo or UploadRepository()
        self._storage = storage

    @property
    def storage(self) -> ObjectStorage:
        """The file store (created on first use)."""
        if self._storage is None:
            self._storage = get_storage()
        return self._storage

    def _limit_bytes(self) -> int:
        return int(get_settings()['max_file_mb']) * MB

    def _get(self, upload_id: uuid.UUID) -> Upload:
        upload = self.repo.get(upload_id)
        if upload is None:
            raise ApiProblemError(404, 'upload_not_found')
        return upload

    def view(self, upload: Upload) -> UploadView:
        """Summary of an upload, with a fresh link to data.json once it is ready."""
        data_url = prepared_url = csv_url = xlsx_url = ''
        get = self.storage.presign_get
        if upload.status == Upload.Status.READY:
            data_url = get(upload.data_key, DATA_LINK_S, public=True)
        if upload.status == Upload.Status.READY and upload.prepared_sha256:
            prepared_url = get(upload.prepared_key, DATA_LINK_S, public=True)
            csv_url = get(upload.export_key('csv'), DATA_LINK_S, public=True)
            xlsx_url = get(upload.export_key('xlsx'), DATA_LINK_S, public=True)
        return UploadView(
            upload_id=upload.id,
            filename=upload.filename,
            file_format=upload.file_format,
            size_bytes=upload.size_bytes,
            status=upload.status,
            error_code=upload.error_code,
            n_rows=upload.n_rows,
            n_cols=upload.n_cols,
            columns=list(upload.columns),
            data_url=data_url,
            n_imputed=upload.n_imputed,
            source_url=upload.source_url,
            edits=dict(upload.edits or {}),
            prepared=dict(upload.prepared or {}),
            prepared_url=prepared_url,
            csv_url=csv_url,
            xlsx_url=xlsx_url,
        )

    def start(self, filename: str, size_bytes: int) -> UploadView:
        """Record a pending upload and return the link the browser sends the file to."""
        name = PurePosixPath(filename.replace('\\', '/')).name.strip()[:255]
        fmt = file_format_of(name)
        if not name or fmt is None:
            raise ApiProblemError(400, 'unsupported_format', params={'name': name})
        limit = self._limit_bytes()
        if size_bytes > limit:
            raise ApiProblemError(413, 'file_too_large', params={'max_mb': limit // MB})
        if size_bytes <= 0:
            raise ApiProblemError(400, 'file_empty')
        upload = self.repo.create(filename=name, file_format=fmt, size_bytes=size_bytes)
        out = self.view(upload)
        out.put_url = self.storage.presign_put(upload.original_key, PUT_LINK_S, public=True)
        return out

    def _fetch_link(self, url: str) -> tuple[bytes, str, str]:
        """Bytes, format and provider of a shared sheet, or an ApiProblemError to show."""
        try:
            plan = plan_download(url)
            fetched = fetch_public_file(plan.download_url, self._limit_bytes())
            fmt = file_format_of_bytes(fetched)
        except LinkFetchError as err:
            logger.info('link fetch failed: %s (%s)', err.code, err)
            status = {'link_unreachable': 502, 'file_too_large': 413}.get(err.code, 400)
            params = {'max_mb': self._limit_bytes() // MB} if err.code == 'file_too_large' else {}
            raise ApiProblemError(status, err.code, params=params) from err
        return fetched.data, fmt, plan.provider

    def from_link(self, url: str) -> UploadView:
        """Fetch a shared sheet into storage; the browser then calls `complete` as for a file."""
        data, fmt, provider = self._fetch_link(url)
        name = f'{LINK_NAMES.get(provider, "Excel online")}.{fmt}'
        upload = self.repo.create(filename=name, file_format=fmt, size_bytes=len(data))
        upload.source_url = url.strip()
        self.repo.save(upload, ['source_url'])
        self.storage.write_bytes(upload.original_key, data, CONTENT_TYPES[fmt])
        return self.view(upload)

    def refresh(self, upload_id: uuid.UUID) -> UploadView:
        """Fetch the sheet again (new answers), have R read it and re-apply the saved edits.

        Edits point at stable row ids, so cells fixed by hand stay fixed; new answers arrive as
        new rows at the end.
        """
        upload = self._get(upload_id)
        if not upload.source_url:
            raise ApiProblemError(409, 'no_source_link')
        data, fmt, _ = self._fetch_link(upload.source_url)
        if fmt != upload.file_format:
            upload.file_format = fmt
        upload.size_bytes = len(data)
        self.storage.write_bytes(upload.original_key, data, CONTENT_TYPES[fmt])
        self.repo.save(upload, ['file_format', 'size_bytes'])
        status = self._read(upload)
        if status.get('status') != 'done':
            code = str((status.get('error') or {}).get('code') or 'internal')
            raise ApiProblemError(422, code)
        self._accept_read(upload, status)
        if upload.status != Upload.Status.READY:
            return self.view(upload)
        if upload.prepared_sha256 or (upload.edits or {}).get('ops'):
            return self.save_edits(upload.id, dict(upload.edits or {'ops': [], 'hidden': []}))
        return self.view(upload)

    def get(self, upload_id: uuid.UUID) -> UploadView:
        """Current state of an upload."""
        return self.view(self._get(upload_id))

    def complete(self, upload_id: uuid.UUID) -> UploadView:
        """The browser says the file is in storage: check it and have R read it."""
        upload = self._get(upload_id)
        if upload.status != Upload.Status.PENDING:
            return self.view(upload)
        size = self.storage.size(upload.original_key)
        if size is None:
            raise ApiProblemError(409, 'file_not_uploaded')
        if size > self._limit_bytes():
            self.storage.delete(upload.original_key)
            return self._fail(upload, 'file_too_large')
        if size != upload.size_bytes:
            upload.size_bytes = size
            self.repo.save(upload, ['size_bytes'])
        status = self._read(upload)
        if status.get('status') != 'done':
            code = str((status.get('error') or {}).get('code') or 'internal')
            return self._fail(upload, code, str((status.get('error') or {}).get('message') or ''))
        self._accept_read(upload, status)
        return self.view(upload)

    def _accept_read(self, upload: Upload, status: dict[str, Any]) -> None:
        """Check R's data.json against its checksum and keep the summary."""
        text = self.storage.read_bytes(upload.data_key)
        if text is None or hashlib.sha256(text).hexdigest() != status.get('sha256'):
            self._fail(upload, 'result_checksum_mismatch')
            return
        upload.status = Upload.Status.READY
        upload.error_code = ''
        upload.n_rows = int(status['n_rows'])
        upload.n_cols = int(status['n_cols'])
        upload.columns = [
            {'name': str(c['name']), 'type': str(c['type'])} for c in status['columns']
        ]
        upload.data_sha256 = str(status['sha256'])
        upload.n_imputed = int(status.get('n_imputed') or 0)
        upload.read_at = timezone.now()
        self.repo.save(
            upload,
            [
                'status',
                'error_code',
                'n_rows',
                'n_cols',
                'columns',
                'data_sha256',
                'n_imputed',
                'read_at',
            ],
        )

    def save_edits(self, upload_id: uuid.UUID, edits: dict[str, Any]) -> UploadView:
        """Store the user's edits and have R apply them (edited table + CSV/XLSX exports)."""
        upload = self._get(upload_id)
        if upload.status != Upload.Status.READY:
            raise ApiProblemError(409, 'upload_not_ready')
        status = self._call_r(upload, 'prepare_data', self._prepare_request(upload, edits))
        if status.get('status') != 'done':
            error = status.get('error') or {}
            code = str(error.get('code') or 'internal')
            if code in {'internal', 'result_upload_failed', 'input_checksum_mismatch'}:
                self._report(upload, code, str(error.get('message') or ''))
            raise ApiProblemError(422, code, params=dict(error.get('params') or {}))
        text = self.storage.read_bytes(upload.prepared_key)
        if text is None or hashlib.sha256(text).hexdigest() != status.get('sha256'):
            self._report(upload, 'result_checksum_mismatch', 'prepared.json')
            raise ApiProblemError(502, 'result_checksum_mismatch')
        upload.edits = edits
        upload.prepared = {
            'n_rows': int(status['n_rows']),
            'n_cols': int(status['n_cols']),
            'columns': [
                {'name': str(c['name']), 'type': str(c['type'])} for c in status['columns']
            ],
            'n_imputed': int(status.get('n_imputed') or 0),
        }
        upload.prepared_sha256 = str(status['sha256'])
        upload.prepared_at = timezone.now()
        self.repo.save(upload, ['edits', 'prepared', 'prepared_sha256', 'prepared_at'])
        return self.view(upload)

    def _prepare_request(self, upload: Upload, edits: dict[str, Any]) -> dict[str, Any]:
        put = self.storage.presign_put
        return {
            'message': 'prepare_data_request',
            'request_id': str(uuid.uuid4()),
            'input': {
                'data_url': self.storage.presign_get(upload.data_key, DATA_LINK_S),
                'sha256': upload.data_sha256,
            },
            'edits': edits,
            'output': {
                'data_url': put(upload.prepared_key, DATA_LINK_S),
                'csv_url': put(upload.export_key('csv'), DATA_LINK_S),
                'xlsx_url': put(upload.export_key('xlsx'), DATA_LINK_S),
            },
        }

    def _read(self, upload: Upload) -> dict[str, Any]:
        """Ask R to read the file."""
        request = {
            'message': 'read_data_request',
            'request_id': str(upload.id),
            'input': {
                'url': self.storage.presign_get(upload.original_key, DATA_LINK_S),
                'file_format': upload.file_format,
            },
            'output': {'data_url': self.storage.presign_put(upload.data_key, DATA_LINK_S)},
        }
        return self._call_r(upload, 'read_data', request)

    def _call_r(self, upload: Upload, what: str, request: dict[str, Any]) -> dict[str, Any]:
        """Call R; R unreachable becomes a 503 the browser may retry."""
        compute = get_compute()
        call = compute.read_data if what == 'read_data' else compute.prepare_data
        try:
            return call(request)
        except (ComputeUnavailableError, ComputeBusyError, ComputeTimeoutError) as err:
            logger.warning('upload %s: R not available (%s)', upload.id, err)
            raise ApiProblemError(503, 'r_not_responding') from err
        except ComputeRejectedError as err:
            self._report(upload, 'engine_rejected', str(err))
            raise ApiProblemError(502, 'engine_rejected') from err
        except ComputeError as err:
            raise ApiProblemError(503, 'r_not_responding') from err

    def _fail(self, upload: Upload, code: str, message: str = '') -> UploadView:
        upload.status = Upload.Status.ERROR
        upload.error_code = code
        self.repo.save(upload, ['status', 'error_code'])
        if code in {'internal', 'result_checksum_mismatch', 'result_upload_failed'}:
            self._report(upload, code, message)
        return self.view(upload)

    def _report(self, upload: Upload, code: str, message: str) -> None:
        get_error_reporter().report(
            source='api', code=code, message=message, context={'upload_id': str(upload.id)}
        )
