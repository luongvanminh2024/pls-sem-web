"""Table of the datasets module: `uploads` (docs/plan.md section 4, dev/plan.md section 2.2).

One row per file a browser sends to storage. Survey values never go into the database: the
file and the table R reads from it stay in storage, under uploads/<id>/.
"""

import uuid

from django.db import models

from accounts.models import Profile


class Upload(models.Model):
    """A data file uploaded through a short-lived link, then read by the R engine."""

    class Status(models.TextChoices):
        PENDING = 'pending'  # link handed out, file not confirmed yet
        READY = 'ready'  # R read the file; data.json is in storage
        ERROR = 'error'  # R or the checks refused the file (see error_code)

    class Format(models.TextChoices):
        CSV = 'csv'
        XLSX = 'xlsx'
        SAV = 'sav'

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    owner = models.ForeignKey(
        Profile, null=True, blank=True, on_delete=models.SET_NULL, related_name='uploads'
    )  # empty = anonymous
    filename = models.CharField(max_length=255)
    file_format = models.CharField(max_length=4, choices=Format)
    size_bytes = models.PositiveBigIntegerField()
    status = models.CharField(max_length=8, choices=Status, default=Status.PENDING)
    error_code = models.CharField(max_length=64, blank=True)
    n_rows = models.PositiveIntegerField(null=True, blank=True)
    n_cols = models.PositiveIntegerField(null=True, blank=True)
    columns = models.JSONField(default=list, blank=True)  # [{name, type}], no cell values
    data_sha256 = models.CharField(max_length=64, blank=True)
    n_imputed = models.PositiveIntegerField(null=True, blank=True)  # empty numeric cells
    # Where the data came from when it was not a file (Google Sheet, OneDrive/SharePoint link).
    source_url = models.TextField(blank=True)
    # The user's edits (data.schema.json `edits`): ops applied by R in order, hidden columns.
    # Kept apart from the file so undo, restore and refresh from a link keep working.
    edits = models.JSONField(default=dict, blank=True)
    # Summary of the last table R prepared from file + edits: {n_rows, n_cols, columns, n_imputed}.
    prepared = models.JSONField(default=dict, blank=True)
    prepared_sha256 = models.CharField(max_length=64, blank=True)
    prepared_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    read_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = 'uploads'

    def __str__(self) -> str:
        return f'{self.filename}:{self.id}:{self.status}'

    @property
    def original_key(self) -> str:
        """Storage key of the file as uploaded."""
        return f'uploads/{self.id}/original.{self.file_format}'

    @property
    def data_key(self) -> str:
        """Storage key of the data_table R wrote (data.schema.json)."""
        return f'uploads/{self.id}/data.json'

    @property
    def prepared_key(self) -> str:
        """Storage key of the edited data_table (what models use)."""
        return f'uploads/{self.id}/prepared.json'

    def export_key(self, fmt: str) -> str:
        """Storage key of the edited table exported as csv or xlsx (step 1.7)."""
        return f'uploads/{self.id}/export.{fmt}'
