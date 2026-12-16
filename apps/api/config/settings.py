"""Django settings for apps/api.

Every secret comes from the environment or the git-ignored `.env` file (CLAUDE.md rule 3).
Nothing here holds a real key.
"""

import os
import secrets
from pathlib import Path
from typing import Any
from urllib.parse import parse_qs, unquote, urlsplit

from django.core.exceptions import ImproperlyConfigured
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / '.env')


def env_bool(name: str, default: bool = False) -> bool:
    """Read a true/false environment variable."""
    value = os.environ.get(name)
    if value is None or value == '':
        return default
    return value.strip().lower() in {'1', 'true', 'yes', 'on'}


def env_list(name: str, default: str = '') -> list[str]:
    """Read a comma-separated environment variable."""
    raw = os.environ.get(name) or default
    return [item.strip() for item in raw.split(',') if item.strip()]


DEBUG = env_bool('DJANGO_DEBUG')

SECRET_KEY = os.environ.get('DJANGO_SECRET_KEY', '')
if not SECRET_KEY:
    if not DEBUG:
        msg = 'DJANGO_SECRET_KEY must be set when DJANGO_DEBUG is off'
        raise ImproperlyConfigured(msg)
    # Development only: a fresh random key per process (sessions do not survive a restart).
    SECRET_KEY = secrets.token_urlsafe(50)

ALLOWED_HOSTS = env_list('DJANGO_ALLOWED_HOSTS', 'localhost,127.0.0.1' if DEBUG else '')

INSTALLED_APPS = [
    'django.contrib.contenttypes',
    'django.contrib.auth',
    'django.contrib.staticfiles',
    'ninja',
    'core',
    'accounts',
    'models_store',
    'datasets',
    'analysis',
    'admin_panel',
]

MIDDLEWARE = [
    'django.middleware.security.SecurityMiddleware',
    'django.middleware.common.CommonMiddleware',
    'django.middleware.clickjacking.XFrameOptionsMiddleware',
]

ROOT_URLCONF = 'config.urls'

TEMPLATES = [
    {
        'BACKEND': 'django.template.backends.django.DjangoTemplates',
        'DIRS': [],
        'APP_DIRS': True,
        'OPTIONS': {'context_processors': ['django.template.context_processors.request']},
    },
]

WSGI_APPLICATION = 'config.wsgi.application'
ASGI_APPLICATION = 'config.asgi.application'


def database_from_url(url: str) -> dict[str, Any]:
    """Turn postgres://user:password@host:port/name?sslmode=require into Django settings.

    An empty URL means the local SQLite file (development only).
    """
    if not url:
        return {'ENGINE': 'django.db.backends.sqlite3', 'NAME': BASE_DIR / 'db.sqlite3'}
    parts = urlsplit(url)
    if parts.scheme not in {'postgres', 'postgresql'}:
        msg = 'DATABASE_URL must start with postgres:// or postgresql://'
        raise ImproperlyConfigured(msg)
    options = {key: values[-1] for key, values in parse_qs(parts.query).items()}
    return {
        'ENGINE': 'django.db.backends.postgresql',
        'NAME': unquote(parts.path.lstrip('/')),
        'USER': unquote(parts.username or ''),
        'PASSWORD': unquote(parts.password or ''),
        'HOST': parts.hostname or '',
        'PORT': str(parts.port or ''),
        'CONN_MAX_AGE': 60,
        'CONN_HEALTH_CHECKS': True,
        'OPTIONS': options,
    }


DATABASES = {'default': database_from_url(os.environ.get('DATABASE_URL', ''))}

DEFAULT_AUTO_FIELD = 'django.db.models.BigAutoField'

LANGUAGE_CODE = 'vi'
TIME_ZONE = 'UTC'
USE_I18N = False  # user-facing text lives in packages/i18n and is rendered by the web app
USE_TZ = True

STATIC_URL = 'static/'
STATIC_ROOT = BASE_DIR / 'staticfiles'

SECURE_CONTENT_TYPE_NOSNIFF = True
X_FRAME_OPTIONS = 'DENY'
