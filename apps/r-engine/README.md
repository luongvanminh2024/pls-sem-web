# apps/r-engine

Standalone R compute service (plumber + mirai + seminr) packaged with Docker (dev/plan.md, section 6).
It knows no database, calls nothing except pre-signed input URLs, and holds a single secret: `HMAC_SECRET`.

- Base image: `rocker/r-ver:4.6.2` pinned by digest (Ubuntu 26.04).
- R packages: pinned in `renv.lock` (declared in `DESCRIPTION` -> `Imports`), installed as Linux binaries from Posit Package Manager.
- Settings: environment variables listed in `.env.example` (names only; values go in `.env`, never committed).

## Run locally (PowerShell, from `apps/r-engine`)

```
docker build -t plsweb-r-engine .
docker run --rm -p 8000:8000 plsweb-r-engine
```

Then open http://localhost:8000/health. Expected:
`{"status":"ok","engine_version":"0.1.0","r_version":"4.6.2","seminr_version":"2.6.0"}`

First build takes about 4 minutes; later builds reuse the cached package layer unless `renv.lock` changes.

## Endpoints

| Method | Path | Auth | Step |
|---|---|---|---|
| GET | `/health` | none | D0.5 |
| POST/GET/DELETE | `/v1/jobs...` | HMAC | D0.7 |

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
R/registry.R              register_analysis(), get_analysis(), run_analysis()
R/analyses/pls/model.R    validate the model against data; build seminr models
R/analyses/pls/pls.R      estimate with seminr; registers "pls"
R/analyses/pls/result.R   fitted model -> result document (overlay, tables, R output)
```
Adding a method = a new folder under `R/analyses/` with one `register_analysis()` call.
Job handling (`/v1/run`, progress and result upload) arrives in D0.7.
Style: tidyverse style guide, checked with `lintr` (`.lintr`) and `styler`; run inside Docker in CI (D0.14).
