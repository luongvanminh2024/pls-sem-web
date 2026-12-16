# apps/api

Application server of **PLS-SEM (SemInR) Web**: Django + Django Ninja, between the web app and the
R engine. It never computes statistics (CLAUDE.md rule 5). Plan: `dev/plan.md`, section 5.

## Layout: four layers in every module

| Layer | Folder | Does | Never |
|---|---|---|---|
| API | `<module>/api/` | Ninja routers + Pydantic schemas, input checks | business rules, ORM |
| Service | `<module>/services/` | business rules (permissions, limits, jobs) | know Supabase / SeaweedFS / R |
| Repository | `<module>/repositories/` | database through the Django ORM | call external services |
| Adapter | `<module>/adapters/` | talk to the outside, implementing a port of `core/ports.py` | business rules |

Each layer calls only the one below it. Adapters are picked in one place, `core/container.py` (D0.11).

Modules: `core` (health, errors, ports, container, cron), `accounts`, `models_store`, `datasets`,
`analysis`, `admin_panel`. `config/` holds settings, URLs and the single `NinjaAPI` object.

## Run locally (Windows PowerShell)

```
cd apps/api
py -m venv .venv
.venv\Scripts\python -m pip install -r requirements-dev.txt
# create .env from .env.example; for local work set DJANGO_DEBUG=true
# (with DEBUG on and no DJANGO_SECRET_KEY, a random key is made per run)
.venv\Scripts\python manage.py runserver 8001
```

- http://localhost:8001/api/health → `{"status": "ok", "version": "0.1.0", "checks": {"database": "ok"}}`
  (HTTP 503 with `"status": "degraded"` when a dependency fails)
- http://localhost:8001/api/docs → API documentation (OpenAPI at `/api/openapi.json`)

Errors always look like `{"error": {"code": "...", "message": "...", "params": {}}}`; the web app shows
`code` through `packages/i18n`.

With `DJANGO_DEBUG` off the server refuses to start unless `DJANGO_SECRET_KEY` is set.

## Checks

```
.venv\Scripts\python -m ruff check .
.venv\Scripts\python -m ruff format --check .
.venv\Scripts\python -m mypy .
.venv\Scripts\python manage.py check
```

Ruff also runs as a pre-commit hook. Python: Vercel supports 3.12–3.14, so code targets 3.12.
Database: `DATABASE_URL` (`postgres://user:password@host:5432/name`); empty means a local SQLite file.
The whole stack, PostgreSQL included, runs with `infra/docker-compose.yml` (see `infra/README.md`).
