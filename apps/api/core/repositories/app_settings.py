"""Reads and writes of `app_settings`."""

from typing import Any

from core.models import AppSetting


class AppSettingRepository:
    """The only place that touches the `app_settings` table."""

    def all(self) -> dict[str, Any]:
        """Every stored setting as key -> value."""
        return dict(AppSetting.objects.values_list('key', 'value'))

    def set(self, key: str, value: Any) -> None:
        """Store one setting."""
        AppSetting.objects.update_or_create(key=key, defaults={'value': value})
