import { execFileSync } from 'node:child_process';
import { loadEnv } from 'vite';
const endpoint = loadEnv('production', process.cwd(), 'VITE_').VITE_AGENTPROOF_API_URL;
if (!endpoint || !/^https:\/\/[^/]+\/?$/.test(endpoint)) {
  throw new Error('Set VITE_AGENTPROOF_API_URL to the production HTTPS origin before building.');
}
execFileSync('pnpm', ['exec', 'vite', 'build'], { stdio: 'inherit' });
