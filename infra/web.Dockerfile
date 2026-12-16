# apps/web dev server for docker compose. Build context: the repository root, because the
# web app reads packages/i18n. Day-to-day UI work can still use `npm run dev` in apps/web.
FROM node:24.24.0-alpine3.25

WORKDIR /repo
COPY packages/i18n packages/i18n
COPY apps/web/package.json apps/web/package-lock.json apps/web/
RUN cd apps/web && npm ci --no-audit --no-fund
COPY apps/web apps/web

RUN chown -R node:node /repo
USER node
WORKDIR /repo/apps/web
EXPOSE 5173
CMD ["npx", "vite", "--host", "0.0.0.0", "--port", "5173", "--strictPort"]
