"""Django app configuration for the admin_panel module."""

from django.apps import AppConfig


class AdminPanelConfig(AppConfig):
    """Admin panel module."""

    name = 'admin_panel'
    default_auto_field = 'django.db.models.BigAutoField'
