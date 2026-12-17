"""The single Django Ninja API object.

Each module adds its own router here. Versioned business endpoints go under /api/v1/...;
/api/health stays unversioned so uptime checks never change.
"""

from ninja import NinjaAPI

from analysis.api.jobs import router as jobs_router
from core.api.cron import router as cron_router
from core.api.engine import router as engine_router
from core.api.errors import register_error_handlers
from core.api.health import router as health_router
from core.version import API_VERSION
from datasets.api.uploads import router as uploads_router

api = NinjaAPI(
    title='PLS-SEM (SemInR) Web API',
    version=API_VERSION,
    description='Application server between the web app and the R engine (dev/plan.md).',
    docs_url='/docs',
    urls_namespace='api',
)
register_error_handlers(api)
api.add_router('/', health_router)
api.add_router('/v1/jobs', jobs_router)
api.add_router('/v1/cron', cron_router)
api.add_router('/v1/uploads', uploads_router)
api.add_router('/v1/engine', engine_router)
