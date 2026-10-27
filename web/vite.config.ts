import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Identificador do build: vai na URL dos catálogos para que um deploy novo não use a
// cópia guardada pelo navegador (cache de 1 hora).
const build = process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 12) || String(Date.now());

export default defineConfig({
  plugins: [react()],
  define: { __BUILD__: JSON.stringify(build) },
  server: { proxy: { '/api': 'http://localhost:3001' } },
});
