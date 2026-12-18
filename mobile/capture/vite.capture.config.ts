// Capture-only dev config: the app's own config plus a browser stub for Node's `crypto`,
// which a shared module imports for server-side signing. Vite dev cannot tree-shake it away;
// nothing on the captured screens calls it.
import { fileURLToPath } from 'node:url';
import { defineConfig, mergeConfig, type ConfigEnv } from 'vite';
import base from '../vite.config';

export default defineConfig((env: ConfigEnv) => mergeConfig(typeof base === 'function' ? base(env) : base, {
  resolve: { alias: [{ find: /^(node:)?crypto$/, replacement: fileURLToPath(new URL('./crypto-stub.ts', import.meta.url)) }] },
  server: { fs: { strict: false } }
}));
