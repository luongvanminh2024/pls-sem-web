"""Django settings for apps/api.

Every secret comes from the environment or the git-ignored `.env` file (CLAUDE.md rule 3).
Nothing here holds a real key.
"""

import os
import secrets
from pathlib import Path
from typing import Any, TypedDict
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

# Vercel picks the entry point from here (it would prefer ASGI if both were set).
WSGI_APPLICATION = 'config.wsgi.application'


SUPABASE_POOLER_PORT = 6543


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
    options: dict[str, Any] = {key: values[-1] for key, values in parse_qs(parts.query).items()}
    # Supabase "transaction pooler" (port 6543, PgBouncer-style): one connection may serve other
    # clients between transactions, so no prepared statements and no server-side cursors.
    pooled = parts.port == SUPABASE_POOLER_PORT
    if pooled:
        options['prepare_threshold'] = None
    return {
        'ENGINE': 'django.db.backends.postgresql',
        'NAME': unquote(parts.path.lstrip('/')),
        'USER': unquote(parts.username or ''),
        'PASSWORD': unquote(parts.password or ''),
        'HOST': parts.hostname or '',
        'PORT': str(parts.port or ''),
        'CONN_MAX_AGE': 60,
        'CONN_HEALTH_CHECKS': True,
        'DISABLE_SERVER_SIDE_CURSORS': pooled,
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

# --- Adapters (core/container.py). Names match .env.example; values only from the environment. ---
PLSWEB_AUTH_BACKEND = os.environ.get('AUTH_BACKEND') or ('dev' if DEBUG else '')
SUPABASE_URL = os.environ.get('SUPABASE_URL', '')  # e.g. https://<ref>.supabase.co (not a secret)
CRON_SECRET = os.environ.get('CRON_SECRET', '')  # bearer token Vercel Cron sends (D0.16)

# --- Error tracking (D0.15): only when SENTRY_DSN is set; never sends request bodies or PII. ---
SENTRY_DSN = os.environ.get('SENTRY_DSN', '')
SENTRY_ENVIRONMENT = os.environ.get('SENTRY_ENVIRONMENT') or ('development' if DEBUG else 'test')
if SENTRY_DSN:
    import sentry_sdk

    sentry_sdk.init(
        dsn=SENTRY_DSN,
        environment=SENTRY_ENVIRONMENT,
        data_collection={'user_info': False, 'http_bodies': []},  # no PII, no request bodies
        traces_sample_rate=0.0,
        max_request_body_size='never',  # uploaded survey data must never leave the platform
    )


class StorageSettings(TypedDict):
    """File store settings read by core.container."""

    backend: str
    endpoint: str
    public_endpoint: str
    bucket: str
    region: str
    access_key: str
    secret_key: str


class RSettings(TypedDict):
    """R engine settings read by core.container."""

    backend: str
    urls: dict[str, str]
    hmac_secret: str
    connect_timeout_s: float
    run_timeout_s: float
    vercel_max_bootstrap: int


PLSWEB_STORAGE: StorageSettings = {
    'backend': os.environ.get('STORAGE_BACKEND', 's3'),
    'endpoint': os.environ.get('S3_ENDPOINT', ''),
    'public_endpoint': os.environ.get('S3_PUBLIC_ENDPOINT', ''),
    'bucket': os.environ.get('S3_BUCKET', ''),
    'region': os.environ.get('S3_REGION') or 'us-east-1',
    'access_key': os.environ.get('S3_ACCESS_KEY', ''),
    'secret_key': os.environ.get('S3_SECRET_KEY', ''),
}

PLSWEB_R: RSettings = {
    'backend': os.environ.get('R_BACKEND', 'local'),
    'urls': {
        'local': os.environ.get('R_LOCAL_URL', ''),
        'vercel': os.environ.get('R_VERCEL_URL', ''),
        'render': os.environ.get('R_RENDER_URL', ''),
    },
    'hmac_secret': os.environ.get('HMAC_SECRET', ''),
    'connect_timeout_s': float(os.environ.get('R_CONNECT_TIMEOUT_S') or 5),
    'run_timeout_s': float(os.environ.get('R_RUN_TIMEOUT_S') or 295),
    # R_BACKEND=fallback: jobs with more bootstrap samples skip Vercel (300 s limit) for Render.
    # D0.17: Vercel runs 5000 in ~60 s, Render free needs ~730 s, so Vercel takes up to 5000.
    'vercel_max_bootstrap': int(os.environ.get('R_VERCEL_MAX_BOOTSTRAP') or 5000),
}

SECURE_CONTENT_TYPE_NOSNIFF = True
if not DEBUG:
    # Vercel and the host sit behind HTTPS proxies that set X-Forwarded-Proto.
    SECURE_PROXY_SSL_HEADER = ('HTTP_X_FORWARDED_PROTO', 'https')
X_FRAME_OPTIONS = 'DENY'
