// Vite config for the web app. The i18n package lives outside apps/web,
// so the dev server is allowed to read the monorepo root.
import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const repoRoot = fileURLToPath(new URL('../..', import.meta.url))

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@i18n': fileURLToPath(new URL('../../packages/i18n', import.meta.url)),
    },
  },
  server: {
    fs: { allow: [repoRoot] },
    // Calls to /api go to Django: local runserver by default, the `api` service under docker compose.
    proxy: {
      '/api': { target: process.env.VITE_API_PROXY ?? 'http://localhost:8001', changeOrigin: true },
    },
  },
})
