# infra

Run the whole PLS-SEM (SemInR) Web stack on one machine with Docker (step D0.9).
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
