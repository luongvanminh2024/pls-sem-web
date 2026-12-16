# PLS-SEM (SemInR) Web

A web app for PLS-SEM analysis: upload survey data, draw the model, run it on R + `seminr`, and export results.
UI language is Vietnamese by default, with an English switch.

## Repository layout (monorepo)

```
apps/
  web/        React + TypeScript (Vite) single-page app
  api/        Django + Django Ninja application server
  r-engine/   R compute service (plumber + mirai + seminr), Docker
packages/
  schemas/    shared JSON Schemas (model, result, job)
  i18n/       UI strings: vi.json, en.json
infra/        Docker Compose for local and self-hosted runs
docs/         functional plan (what to build)
design/       UI design; design/prototype-creative is the reference prototype
dev/          technical plan (dev/plan.md) and dev progress (dev/memory.md)
```

## Where to start

- Project status: `memory.md`
- Functional plan: `docs/plan.md`
- Technical plan and step order (D0.1 -> D8): `dev/plan.md`
- Project rules: `CLAUDE.md`

## Local setup

Each app documents its own setup in its folder as it is scaffolded.
Shared tooling:

```
py -m pip install pre-commit
pre-commit install
```

## Secrets

Never commit `.env` files or keys. Each app ships a `.env.example` listing variable names only;
real values live in local `.env` files (git-ignored) or in the Vercel / Render / host settings.
