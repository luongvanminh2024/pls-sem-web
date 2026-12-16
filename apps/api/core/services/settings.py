"""Administrator settings with defaults (docs/plan.md section 4, `app_settings`)."""

from typing import Any

from core.repositories.app_settings import AppSettingRepository

DEFAULT_SETTINGS: dict[str, Any] = {
    'max_file_mb': 10,
    'runs_per_minute': 5,
    'max_bootstrap': 5000,
    'anonymous_retention_months': 6,
}


def get_settings(repo: AppSettingRepository | None = None) -> dict[str, Any]:
    """Defaults overlaid with whatever the administrator stored."""
    stored = (repo or AppSettingRepository()).all()
    return {**DEFAULT_SETTINGS, **{k: v for k, v in stored.items() if k in DEFAULT_SETTINGS}}
