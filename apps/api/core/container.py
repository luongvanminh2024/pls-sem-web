"""The one place that picks adapters from configuration (dev/plan.md, section 7a).

Services ask for ports here (`get_storage()`, `get_compute()`...), never import providers, so a
test or a new provider only changes this file and the environment variables.
"""

from functools import cache

from django.conf import settings
from django.core.exceptions import ImproperlyConfigured

from accounts.adapters.dev_fake_auth import DevFakeAuth
from accounts.adapters.supabase_jwt import SupabaseJwtVerifier
from core.adapters.db_error_reporter import DbErrorReporter
from core.adapters.fallback_r_client import FallbackRClient
from core.adapters.http_r_client import HttpRClient
from core.adapters.s3_storage import S3Config, S3Storage
from core.adapters.sentry_error_reporter import SentryErrorReporter
from core.ports import AuthVerifier, ComputeClient, ErrorReporter, ObjectStorage


def _require(value: str, name: str) -> str:
    if not value:
        msg = f'{name} is not set'
        raise ImproperlyConfigured(msg)
    return value


@cache
def get_storage() -> ObjectStorage:
    """The file store chosen by STORAGE_BACKEND (today only `s3`)."""
    cfg = settings.PLSWEB_STORAGE
    if cfg['backend'] != 's3':
        msg = f'unknown STORAGE_BACKEND {cfg["backend"]!r}'
        raise ImproperlyConfigured(msg)
    return S3Storage(
        S3Config(
            endpoint=_require(cfg['endpoint'], 'S3_ENDPOINT'),
            bucket=_require(cfg['bucket'], 'S3_BUCKET'),
            access_key=_require(cfg['access_key'], 'S3_ACCESS_KEY'),
            secret_key=_require(cfg['secret_key'], 'S3_SECRET_KEY'),
            region=cfg['region'],
            public_endpoint=cfg['public_endpoint'],
        )
    )


def make_r_client(name: str) -> HttpRClient:
    """One HttpRClient for the R engine called `name` (local | vercel | render)."""
    cfg = settings.PLSWEB_R
    url = cfg['urls'].get(name, '')
    return HttpRClient(
        name=name,
        base_url=_require(url, f'R_{name.upper()}_URL'),
        secret=_require(cfg['hmac_secret'], 'HMAC_SECRET'),
        connect_timeout_s=cfg['connect_timeout_s'],
        run_timeout_s=cfg['run_timeout_s'],
    )


@cache
def get_compute() -> ComputeClient:
    """The R engine chosen by R_BACKEND (local | vercel | render | fallback)."""
    backend = settings.PLSWEB_R['backend']
    if backend == 'fallback':
        return FallbackRClient(
            make_r_client('vercel'),
            make_r_client('render'),
            max_primary_bootstrap=settings.PLSWEB_R['vercel_max_bootstrap'],
        )
    if backend not in settings.PLSWEB_R['urls']:
        msg = f'unknown R_BACKEND {backend!r}'
        raise ImproperlyConfigured(msg)
    return make_r_client(backend)


@cache
def get_auth_verifier() -> AuthVerifier:
    """Login check chosen by AUTH_BACKEND (`dev` locally, `supabase` in test and production)."""
    backend = settings.PLSWEB_AUTH_BACKEND
    if backend == 'dev':
        return DevFakeAuth(debug=settings.DEBUG)
    if backend == 'supabase':
        return SupabaseJwtVerifier(_require(settings.SUPABASE_URL, 'SUPABASE_URL'))
    msg = f'unknown AUTH_BACKEND {backend!r}'
    raise ImproperlyConfigured(msg)


@cache
def get_error_reporter() -> ErrorReporter:
    """Where errors go: always app_errors, plus Sentry when SENTRY_DSN is set."""
    if settings.SENTRY_DSN:
        return SentryErrorReporter(DbErrorReporter())
    return DbErrorReporter()
