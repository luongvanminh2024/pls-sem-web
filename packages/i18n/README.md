# packages/i18n

UI strings: `vi.json` (default) and `en.json`. Every user-facing string lives here, never in code (CLAUDE.md rule 1).

- Keys are flat and dotted (`tb.model`, `toast.opened`); placeholders use single braces: `Opened {name}`.
- The initial 612 keys were converted from `design/prototype-creative/i18n.js` (step D0.3), plus app keys (`app.*`, `home.*`, `lang.*`).
- Every key must exist in both files with the same placeholders. Check with:
  `npm run i18n:check` (inside `apps/web`) or `node packages/i18n/scripts/check-keys.mjs`.
