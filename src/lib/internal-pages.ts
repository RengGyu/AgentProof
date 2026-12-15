import { notFound } from "next/navigation";

/** Operator-only pages are hidden on the production deployment unless this flag is exactly "true". */
export const INTERNAL_PAGES_FLAG = "AGENTPROOF_INTERNAL_PAGES_ENABLED";

/**
 * Vercel production (VERCEL_ENV=production) hides internal pages; Vercel preview and
 * development keep them. Outside Vercel, a production Node build is treated as production
 * so an unknown host fails closed. Only explicit configuration opts back in.
 */
export function internalPagesEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
  if (env[INTERNAL_PAGES_FLAG] === "true") return true;
  if (env.VERCEL_ENV) return env.VERCEL_ENV !== "production";
  return env.NODE_ENV !== "production";
}

export function requireInternalPage(env: NodeJS.ProcessEnv = process.env): void {
  if (!internalPagesEnabled(env)) notFound();
}
