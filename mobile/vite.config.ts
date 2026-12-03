import { fileURLToPath } from 'node:url';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
export default defineConfig(({ mode }) => {
  const origin = (loadEnv(mode, process.cwd(), 'VITE_').VITE_AGENTPROOF_API_URL ?? '').replace(/\/$/, '');
  return ({ define: { __PUBLIC_URLS__: JSON.stringify({ privacy: `${origin}/privacy`, deletion: `${origin}/account/delete` }) }, plugins: [react()], resolve: { alias: { '@': fileURLToPath(new URL('../src', import.meta.url)) }, dedupe: ["react", "react-dom"] }, build: { outDir: 'dist', emptyOutDir: true } });
});
