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

## Tables and the job life cycle (D0.10)

| Table | Module | Holds |
|---|---|---|
| `profiles` | accounts | one row per account; `id` = login provider's account id |
| `jobs` | analysis | one computation request; the database is the source of truth for its status |
| `runs` | analysis | run log, one row per ended job (sizes and timings, never survey data) |
| `app_errors` | core | errors for admins (screen A4); `context` never holds survey data |
| `app_settings` | core | admin settings as key -> JSON; defaults in `core/services/settings.py` |

Tables are created only by Django migrations (`python manage.py migrate`), never by hand in Supabase.

Job status changes go only through `analysis.services.jobs.JobService.move()`. The allowed moves live
in one place, `analysis/job_state.py` (`queued -> dispatched -> running -> done/error/cancelled`,
back to `queued` to resend, at most 3 sends). After a move to `done` or `error` is committed, the
service sends `job_finished` / `job_failed` (`analysis/events.py`); listeners in `analysis/handlers.py`
add the `runs` row and, for failures, the `app_errors` row.

Manual check: `python manage.py shell < devtools/try_job_state.py` (prints PASS/FAIL).

## Uploads API (D1 step 1.1, no login yet)

| Call | Does |
|---|---|
| `POST /api/v1/uploads` `{filename, size_bytes}` | Checks .csv/.xlsx/.sav and the `max_file_mb` limit; returns `put_url` (10 min) |
| browser `PUT put_url` | Sends the file straight to storage (Vercel takes at most 4.5 MB per request) |
| `POST /api/v1/uploads/{id}/complete` | R reads the file (`/v1/read-data`), writes `uploads/{id}/data.json`; answer has rows, columns and `data_url` |
| `GET /api/v1/uploads/{id}` | Same summary with a fresh `data_url` |
| `PUT /api/v1/uploads/{id}/edits` `{ops, hidden}` | Stores the edits (set, delete_rows, add_row, delete_cols); R applies them to data.json, recomputes column means, writes `prepared.json`, `export.csv`, `export.xlsx`; answer has `prepared_url`, `csv_url`, `xlsx_url` |
| `POST /api/v1/uploads/from-link` `{url}` | Django fetches a shared Google Sheet (CSV export) or OneDrive/SharePoint Excel (download=1 / shares API) into storage; then call `/complete`. Only https on Google/Microsoft hosts, every redirect checked, size capped (`core/adapters/public_links.py`) |
| `POST /api/v1/uploads/{id}/refresh` | Fetches the link again (new answers), R reads it, saved edits are applied again (row ids keep hand-fixed cells; `rename` ops point at the original column names, so variable codes stay) |
| `POST /api/v1/engine/wake` | Pings R's `/health` so a sleeping free host starts waking; the upload screen calls it on open |

Errors carry a code (`unsupported_format`, `file_too_large`, `file_empty`, `file_unreadable`,
`r_not_responding`...) that the web app translates (`uploadErr.*`). Only the summary is stored
in the `uploads` table; cell values stay in storage. The web app also shows an instant,
clearly labelled browser preview of .csv/.xlsx files (papaparse, read-excel-file) until R's
reading, the official one, replaces it. Old uploads are not cleaned yet.

## Jobs API (D0.12, temporary: built-in `mobi` sample, no login)

| Call | Does |
|---|---|
| `POST /api/v1/jobs` `{"sample": "mobi"}` | records a `queued` job, answers at once |
| `POST /api/v1/jobs/{id}/run` | hands a queued job to R and waits for its answer; any other state is returned unchanged (no double runs) |
| `GET /api/v1/jobs/{id}` | status; while R works, Django reads `jobs/{id}/progress.json` from storage (never asks R) |
| `GET /api/v1/jobs/{id}/result` | short-lived link to `result.json` once `done` (sha256 checked first) |

`notice` in the answer tells the web app why a job waits: `engine_starting` (R asleep or down),
`engine_busy` (429), `resending` (R went quiet for 120 s; the job is queued again, at most 3 sends,
then `error` with code `r_not_responding`). Logic: `analysis/services/runner.py`.

After changing any request or answer shape, run `python manage.py export_openapi` (writes
`packages/schemas/api/openapi.json`) and `npm run api:types` in `apps/web` (see apps/web/README.md).

## Daily housekeeping (D0.16)

Vercel Cron calls `GET /api/v1/cron/daily` every day at 20:00 UTC (03:00 Vietnam time;
`crons` in `vercel.json`) with `Authorization: Bearer $CRON_SECRET`. It wakes the database,
settles jobs unfinished for over an hour (R's last status from progress.json, otherwise `error`
`abandoned`) and writes an `info` row `cron_daily` in app_errors. Elsewhere:
`python manage.py run_daily`. Check: `devtools/try_cron.py` (in the api container).

## Deploying (D0.15)

- Vercel project `plsweb-api-test` is connected to GitHub (root directory `apps/api`): every push
  to `main` deploys, unless `scripts/vercel-ignore.sh` finds no change under `apps/api`.
- `vercel.json` sets `"framework": "django"` and the daily cron. Vercel reads `manage.py`, uses
  `config.wsgi`, installs `requirements.txt` and takes Python from `.python-version`.
  `.vercelignore` leaves out `pyproject.toml`, otherwise Vercel skips `requirements.txt`.
- After `migrate` on Supabase run `python manage.py lock_public_tables` (RLS on, no policies,
  API roles revoked), so the publishable key cannot read or write any table.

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
