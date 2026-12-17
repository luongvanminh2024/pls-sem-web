"""Uploading a data file (dev/plan.md section 2.2, docs/plan.md step 1.1).

1. `start`: check the name and size, record a pending upload, hand out a short-lived link that
   lets the browser PUT the file straight into storage (Vercel takes at most 4.5 MB per request,
   so files never pass through Django).
2. `complete`: confirm the file is there and not larger than allowed, then ask the R engine to
   read it. R writes the whole table to uploads/<id>/data.json; Django keeps only a summary
   (rows, columns, column names) and gives the browser a short-lived link to data.json.
"""

import hashlib
import logging
import uuid
from dataclasses import dataclass, field
from pathlib import PurePosixPath
from typing import Any

from django.utils import timezone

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

logger = logging.getLogger(__name__)

PUT_LINK_S = 600  # the browser has 10 minutes to send the file
DATA_LINK_S = 600  # and to download the table R wrote
MB = 1024 * 1024
FORMATS = {'.csv': 'csv', '.xlsx': 'xlsx', '.sav': 'sav'}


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
        data_url = ''
        if upload.status == Upload.Status.READY:
            data_url = self.storage.presign_get(upload.data_key, DATA_LINK_S, public=True)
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
        text = self.storage.read_bytes(upload.data_key)
        if text is None or hashlib.sha256(text).hexdigest() != status.get('sha256'):
            return self._fail(upload, 'result_checksum_mismatch')
        upload.status = Upload.Status.READY
        upload.error_code = ''
        upload.n_rows = int(status['n_rows'])
        upload.n_cols = int(status['n_cols'])
        upload.columns = [
            {'name': str(c['name']), 'type': str(c['type'])} for c in status['columns']
        ]
        upload.data_sha256 = str(status['sha256'])
        upload.read_at = timezone.now()
        self.repo.save(
            upload,
            ['status', 'error_code', 'n_rows', 'n_cols', 'columns', 'data_sha256', 'read_at'],
        )
        return self.view(upload)

    def _read(self, upload: Upload) -> dict[str, Any]:
        """Ask R to read the file; R unreachable becomes a 503 the browser may retry."""
        request = {
            'message': 'read_data_request',
            'request_id': str(upload.id),
            'input': {
                'url': self.storage.presign_get(upload.original_key, DATA_LINK_S),
                'file_format': upload.file_format,
            },
            'output': {'data_url': self.storage.presign_put(upload.data_key, DATA_LINK_S)},
        }
        try:
            return get_compute().read_data(request)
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
