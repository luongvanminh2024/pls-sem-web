"""Reads and writes of `uploads`."""

import uuid
from typing import Any

from datasets.models import Upload


class UploadRepository:
    """The only place that touches the `uploads` table."""

    def create(self, **fields: Any) -> Upload:
        """Insert a new pending upload."""
        return Upload.objects.create(**fields)

    def get(self, upload_id: uuid.UUID) -> Upload | None:
        """Return one upload, or None."""
        return Upload.objects.filter(pk=upload_id).first()

    def save(self, upload: Upload, fields: list[str]) -> None:
        """Write only the given columns."""
        upload.save(update_fields=fields)
