// Dev-only harness: renders a stored report on the real report screen with the app's CSS.
// Not part of the Next.js app or the mobile build. Run from the repo root:
//   REPORT_DIR=/path/to/reports node_modules/.bin/vite --config scripts/dev/report-screen/vite.config.mjs
// and open /?run=a-14 (reads $REPORT_DIR/a-14.report.json; no network or model calls).
import { fileURLToPath } from "node:url";
const root = fileURLToPath(new URL(".", import.meta.url));
export default {
  root,
  publicDir: process.env.REPORT_DIR || false,
  oxc: { jsx: { runtime: "automatic" } },
  resolve: { alias: { "@": fileURLToPath(new URL("../../../src", import.meta.url)), crypto: fileURLToPath(new URL("./node-crypto-stub.mjs", import.meta.url)), "node:crypto": fileURLToPath(new URL("./node-crypto-stub.mjs", import.meta.url)) } },
  server: { port: Number(process.env.PORT || 5199), strictPort: true, fs: { allow: [fileURLToPath(new URL("../../..", import.meta.url))] } }
};
