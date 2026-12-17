# apps/web

React + TypeScript single-page app (Vite). See `dev/plan.md`, section 4.

## Commands (run inside `apps/web`)

| Command             | What it does                                 |
| ------------------- | -------------------------------------------- |
| `npm install`       | Install dependencies                         |
| `npm run dev`       | Start the dev server (http://localhost:5173) |
| `npm run lint`      | ESLint (type-aware)                          |
| `npm run typecheck` | TypeScript check, no output files            |
| `npm run build`     | Production build into `dist/`                |
| `npm run format`    | Format with Prettier                         |
| `npm run api:types` | Regenerate `src/shared/api/schema.gen.ts`    |
| `npm run api:check` | Fail if `schema.gen.ts` is out of date       |

UI strings are read from `packages/i18n/*.json` (alias `@i18n`); never hard-code text in components.

## API types (D0.13)

The types of every `/api` call come from Django's OpenAPI document, never written by hand:

1. Change the API in `apps/api`, then export the document:
   `apps/api/.venv/Scripts/python apps/api/manage.py export_openapi` → `packages/schemas/api/openapi.json`.
2. In `apps/web`: `npm run api:types` rewrites `src/shared/api/schema.gen.ts` (do not edit it; Prettier and
   ESLint skip it).
3. `npm run typecheck` now points at every place in the web app that uses a renamed or removed field.

Commit `openapi.json` and `schema.gen.ts` together with the API change; CI runs `api:check`.
`openapi-typescript` asks for TypeScript 5 as a peer; `overrides` in `package.json` lets it use our TypeScript 6.

## Deploying

Vercel project `plsweb-web-test` is connected to GitHub (root directory `apps/web`, files outside
it included so `packages/i18n` is found). Every push to `main` deploys, unless
`scripts/vercel-ignore.sh` finds no change under `apps/web` or `packages/i18n`.
`vercel.json` sends `/api/*` to the Django project.
