"""Tables of the core module: `app_errors` and `app_settings` (dev/plan.md section 8)."""

from django.db import models


class AppError(models.Model):
    """One error worth showing to administrators (screen A4).

    `context` must never hold survey data: ids, codes, sizes and timings only.
    """

    class Source(models.TextChoices):
        WEB = 'web'
        API = 'api'
        R = 'r'

    id = models.BigAutoField(primary_key=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    source = models.CharField(max_length=5, choices=Source)
    code = models.CharField(max_length=64)
    message = models.TextField(blank=True)
    # Plain ids (not foreign keys) so an error row never blocks deleting a job or a profile.
    job_id = models.UUIDField(null=True, blank=True, db_index=True)
    user_id = models.UUIDField(null=True, blank=True)
    context = models.JSONField(default=dict, blank=True)

    class Meta:
        db_table = 'app_errors'

    def __str__(self) -> str:
        return f'{self.source}:{self.code}'


class AppSetting(models.Model):
    """One administrator setting (key -> JSON value), e.g. max_bootstrap = 5000.

    Defaults live in core.services.settings, so a missing row means "use the default".
    """

    key = models.CharField(max_length=64, primary_key=True)
    value = models.JSONField()
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'app_settings'

    def __str__(self) -> str:
        return self.key
