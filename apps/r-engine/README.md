# apps/r-engine

Standalone R compute service (plumber + mirai + seminr) packaged with Docker (dev/plan.md, section 6).
It knows no database, calls nothing except pre-signed input URLs, and holds a single secret: `HMAC_SECRET`.

- Base image: `rocker/r-ver:4.6.2` pinned by digest (Ubuntu 26.04).
- R packages: pinned in `renv.lock` (declared in `DESCRIPTION` -> `Imports`), installed as Linux binaries from Posit Package Manager.
- Settings: environment variables listed in `.env.example` (names only; values go in `.env`, never committed).

## Run locally (PowerShell, from `apps/r-engine`)

```
docker build -t plsweb-r-engine .
docker run --rm -p 8000:8000 --env-file .env plsweb-r-engine
```

The engine refuses to start without `HMAC_SECRET` (32+ characters). For local runs create `.env` once with
`node devtools/try-run.mjs init-env` (random values, git-ignored) and add `--env-file .env` to `docker run`.

Then open http://localhost:8000/health. Expected:
`{"status":"ok","engine_version":"0.2.0","r_version":"4.6.2","seminr_version":"2.6.0","workers":1,"running":0}`

First build takes about 4 minutes; later builds reuse the cached package layer unless `renv.lock` changes.

## Endpoints

| Method | Path | Auth | Step |
|---|---|---|---|
| GET | `/health` | none | D0.5 |
| POST | `/v1/run` | HMAC | D0.7: run one job in a worker; writes progress.json and result.json to the pre-signed URLs; returns the final job_status. `429` busy, `409` same job already running, `400` bad request, `401` bad signature |
| POST | `/v1/bench` | HMAC | D0.7: mobi PLS + N bootstraps, returns seconds and peak memory. Only with `BENCH_ENABLED=true` |

Signature: headers `X-Plsweb-Timestamp` (unix seconds, max 5 min skew) and `X-Plsweb-Signature` =
hex HMAC-SHA256 of `"<timestamp>\n<METHOD>\n<path>\n<sha256 hex of body>"` with `HMAC_SECRET`.

## End-to-end check without Django (D0.7)

```
cd apps/r-engine
docker build -t plsweb-r-engine .
node devtools/try-run.mjs init-env          # once
docker run --rm -v "${PWD}:/w" -w /w plsweb-r-engine Rscript -e "dir.create('out', showWarnings=FALSE); write.csv(seminr::mobi, 'out/mobi.csv', row.names = FALSE)"
node devtools/try-run.mjs
```

The tool starts a throwaway S3 store (SeaweedFS) and the engine on a private Docker network, plays Django's role
(signs requests, pre-signs storage URLs) and prints PASS/FAIL for: signature checks, progress 0 -> 100, sha256 of
`result.json`, re-sent job, invalid model, missing input file, CSV input, `/health` while busy, `429`, `409`, benchmark.

## Deploy to Vercel (Container runtime, beta) and benchmark (D0.7b)

```
cd apps/r-engine
npx vercel@latest login
npx vercel@latest link --yes --project plsweb-r-engine
npx vercel@latest project update --framework container
# set env vars in the Vercel project: HMAC_SECRET (sensitive), PORT=8000, BENCH_ENABLED=true,
# R_WORKERS=1, SEMINR_CORES=1, JOB_TIMEOUT_S=290, R_BACKEND_NAME=vercel
npx vercel@latest deploy --prod
node devtools/try-run.mjs bench https://plsweb-r-engine.vercel.app 2000 5000
```

Vercel builds the image from the Dockerfile; `.vercelignore` keeps `.env` and `out/` out of the upload.
The bench command signs with `HMAC_SECRET` from the local `.env`, so it must match the Vercel value.

## Add an R package

1. Add it to `Imports` in `DESCRIPTION`.
2. Regenerate the lockfile inside the base image:
   `docker run --rm -v "${PWD}:/work" -w /work rocker/r-ver:4.6.2 bash scripts/update-lock.sh`
3. If the build then reports a missing system library, add it to the `apt-get install` line in the `Dockerfile` (and in `scripts/update-lock.sh`).

## Run an analysis by hand (D0.6)

From the repo root (PowerShell), after building the image:

```
docker run --rm -v "${PWD}:/repo" -w /repo/apps/r-engine plsweb-r-engine `
  Rscript scripts/run-example.R ../../packages/schemas/examples/mobi.plsweb out/result-mobi.json
```

It prints the path coefficients and writes the full result (result.schema.json) to `apps/r-engine/out/` (git-ignored).
Check it against the schema with `node scripts/validate.mjs ../../apps/r-engine/out/result-mobi.json` in `packages/schemas`.
`scripts/reference-mobi.R` is the same model in plain seminr, to paste into RStudio and compare.

## Code layout

```
R/main.R                  entry point: reads env, loads the engine, starts plumber
R/api.R                   plumber routes (thin)
R/load.R                  sources errors, registry and all plug-ins
R/errors.R                plsweb_abort(): errors with a machine code (job.schema.json error.code)
R/security.R              HMAC signature check
R/io.R                    download input / upload progress and result via pre-signed URLs (with retries)
R/jobs.R                  execute_job(): one job in a worker, progress + result upload, error -> status; run_bench()
R/registry.R              register_analysis(), get_analysis(), run_analysis()
R/analyses/pls/model.R    validate the model against data; build seminr models
R/analyses/pls/pls.R      estimate with seminr; registers "pls"
R/analyses/pls/result.R   fitted model -> result document (overlay, tables, R output)
```
Adding a method = a new folder under `R/analyses/` with one `register_analysis()` call.
Style: tidyverse style guide (`styler`), checked with `lintr` (`.lintr`, lines up to 120 characters). Run the check
inside the engine image, as CI does (D0.14):
`docker run --rm --user root --entrypoint Rscript -v "${PWD}:/src" -w /src plsweb-r-engine scripts/lint.R`.
