"""Django app configuration for the analysis module."""

from django.apps import AppConfig


class AnalysisConfig(AppConfig):
    """Analysis module."""

    name = 'analysis'
    default_auto_field = 'django.db.models.BigAutoField'

    def ready(self) -> None:
        """Wire the job event handlers."""
        from analysis import handlers  # noqa: PLC0415

        handlers.connect()
