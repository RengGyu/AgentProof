import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
vi.mock("next/navigation", () => ({ notFound: () => { throw Error("404"); } }));
import { internalPagesEnabled, requireInternalPage } from "./internal-pages";
import OpsDashboardPage from "@/app/ops/page";
import TenantDashboardPage from "@/app/tenant/page";

const env = (values: Record<string, string>) => values as unknown as NodeJS.ProcessEnv;

describe("internal page gate", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("hides internal pages on Vercel production", () => {
    expect(internalPagesEnabled(env({ NODE_ENV: "production", VERCEL_ENV: "production" }))).toBe(false);
    expect(() => requireInternalPage(env({ NODE_ENV: "production", VERCEL_ENV: "production" }))).toThrow("404");
  });

  it("keeps Vercel preview and development working", () => {
    expect(internalPagesEnabled(env({ NODE_ENV: "production", VERCEL_ENV: "preview" }))).toBe(true);
    expect(internalPagesEnabled(env({ NODE_ENV: "production", VERCEL_ENV: "development" }))).toBe(true);
    expect(internalPagesEnabled(env({ NODE_ENV: "development" }))).toBe(true);
    expect(internalPagesEnabled(env({ NODE_ENV: "test" }))).toBe(true);
  });

  it("fails closed for a production build outside Vercel", () => {
    expect(internalPagesEnabled(env({ NODE_ENV: "production" }))).toBe(false);
  });

  it("opts in only with the exact explicit flag", () => {
    const production = { NODE_ENV: "production", VERCEL_ENV: "production" };
    expect(internalPagesEnabled(env({ ...production, AGENTPROOF_INTERNAL_PAGES_ENABLED: "true" }))).toBe(true);
    for (const value of ["1", "TRUE", "yes", " true", ""]) {
      expect(internalPagesEnabled(env({ ...production, AGENTPROOF_INTERNAL_PAGES_ENABLED: value }))).toBe(false);
    }
  });

  it("returns 404 for /ops in production and renders it in preview", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("VERCEL_ENV", "production");
    vi.stubEnv("AGENTPROOF_INTERNAL_PAGES_ENABLED", "");
    expect(() => OpsDashboardPage()).toThrow("404");
    vi.stubEnv("VERCEL_ENV", "preview");
    expect(OpsDashboardPage()).toBeTruthy();
  });

  it("returns 404 for /tenant in production and renders it with the opt-in flag", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("VERCEL_ENV", "production");
    vi.stubEnv("AGENTPROOF_INTERNAL_PAGES_ENABLED", "");
    expect(() => TenantDashboardPage()).toThrow("404");
    vi.stubEnv("AGENTPROOF_INTERNAL_PAGES_ENABLED", "true");
    expect(TenantDashboardPage()).toBeTruthy();
  });

  it("evaluates the /ops and /tenant gates per request instead of at build time", () => {
    for (const page of ["src/app/ops/page.tsx", "src/app/tenant/page.tsx"]) {
      expect(readFileSync(page, "utf8")).toMatch(/export const dynamic = "force-dynamic";/);
    }
  });
});
