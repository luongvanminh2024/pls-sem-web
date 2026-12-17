# infra

Run the whole PLS-SEM (SemInR) Web stack on one machine with Docker (step D0.9).
Step-by-step guide in Vietnamese for the project owner: `docs/chay-localhost.md`.
`docker-compose.host.yml` for the self-hosted server comes in phase D8.

## Start

From the repository root, with Docker Desktop running:

```
node infra/scripts/init-env.mjs                       # once: random secrets in infra/.env (git-ignored)
docker compose -f infra/docker-compose.yml up --build # first run builds the images (R takes ~4 min)
```

Add `-d` to run in the background; stop with `docker compose -f infra/docker-compose.yml down`
(add `-v` to also delete the database and stored files).

| Service | Address | What to see |
|---|---|---|
| web (Vite dev server) | http://localhost:5173 | "Xin chào"; `/api/...` is proxied to Django |
| api (Django) | http://localhost:8001/api/health | `{"status": "ok", ..., "checks": {"database": "ok"}}` |
| api docs | http://localhost:8001/api/docs | API documentation |
| r-engine | http://localhost:8000/health | `"status":"ok"` |
| SeaweedFS admin | http://localhost:9333 | cluster status page |
| SeaweedFS S3 | http://localhost:8333 | S3 API (signed requests only), bucket `plsweb` |
| PostgreSQL 17 | localhost:5432 | user and database `plsweb` |

## How it fits together

- `postgres` and `seaweedfs` keep their data in the Docker volumes `pgdata` and `seaweeddata`.
- `seaweedfs/start.sh` builds the S3 key file inside the container from `S3_ACCESS_KEY` / `S3_SECRET_KEY`,
  so no key is ever written to a committed file. `seaweedfs-init` creates the bucket once.
- `api` waits for the database and the bucket, applies migrations, then starts. It already receives the
  R and S3 settings that the adapters will read from D0.11.
- `web` is built from the repository root (`infra/web.Dockerfile`) because it reads `packages/i18n`.
  It does not reload on file changes; for UI work run `npm run dev` in `apps/web` instead.
- Image versions are pinned: postgres `17.12-alpine3.25` (same major as Supabase), seaweedfs `4.58`,
  python `3.14.11-slim-trixie` (newest Python on Vercel), node `24.24.0-alpine3.25` (LTS).

## Failure drills (D0.12b)

`apps/api/devtools/drill_failures.py` plays the web app's loop and breaks things with docker commands
(run from `apps/api` with the stack up):

| Drill | Command | Expected |
|---|---|---|
| R off when Run is pressed | `.venv/Scripts/python devtools/drill_failures.py stopped-r` | job waits as `queued` ("starting the compute server"), finishes by itself once R is back, R runs it once |
| R dies mid-job, 3 times | restart the stack with `DEBUG_DELAY_S=20 JOB_STALE_S=15` (PowerShell: `$env:DEBUG_DELAY_S=20; $env:JOB_STALE_S=15`), then `... drill_failures.py killed-r` | job sent again twice, then `error` `r_not_responding` + one `app_errors` row; never two runs at once |
| result.json altered | `... drill_failures.py bad-result` | `error` `result_checksum_mismatch` + one `app_errors` row |
| browser offline | in the page, make `fetch` fail for a while (DevTools → Network → Offline) during a run | yellow "Connection lost, retrying…" bar; when back online the result appears, nothing is lost |

`DEBUG_DELAY_S` pauses every R job (drills only, never in deployments); `JOB_STALE_S` (default 120) is
how long Django waits for progress.json to change before sending a job again. Keep `JOB_STALE_S`
larger than `DEBUG_DELAY_S` except in the `killed-r` drill. Restart without them afterwards:
`docker compose -f infra/docker-compose.yml up -d r-engine api`.
