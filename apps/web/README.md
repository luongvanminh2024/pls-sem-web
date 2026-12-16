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

UI strings are read from `packages/i18n/*.json` (alias `@i18n`); never hard-code text in components.
