import { afterEach, describe, expect, it, vi } from "vitest";
import {
  clampTenantPlanSideEffects,
  clearUsageQuotaForTests,
  readUsageQuotaPlanCapabilities,
  readUsageQuotaLimits,
  readUsageQuotaStatus,
  reserveTenantAnalysisLimit,
  reserveUsageQuota,
  tenantAnalysisLimitMessage,
  tenantAnalysisTargetKey,
  usageQuotaPublicReason,
  UsageQuotaStoreError
} from "./usage-quota";

describe("usage quota", () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    clearUsageQuotaForTests();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    global.fetch = originalFetch;
  });

  it("allows requests without consuming quota when enforcement is disabled", async () => {
    await expect(reserveUsageQuota({
      tenantId: "tenant_a",
      feature: "github_app_analysis",
      idempotencyKey: "delivery:repo:sha"
    }, {} as NodeJS.ProcessEnv)).resolves.toEqual(expect.objectContaining({
      allowed: true,
      enforced: false,
      store: "none",
      reason: "quota-disabled"
    }));
  });

  it("fails closed for invalid quota limits without leaking raw config", async () => {
    const env = {
      AGENTPROOF_USAGE_QUOTA_ENFORCEMENT_ENABLED: "true",
      AGENTPROOF_USAGE_QUOTA_LIMITS: "{not-json"
    } as unknown as NodeJS.ProcessEnv;

    expect(readUsageQuotaLimits(env)).toBeNull();
    await expect(reserveUsageQuota({
      tenantId: "tenant_a",
      feature: "github_app_analysis",
      idempotencyKey: "delivery:repo:sha"
    }, env)).resolves.toEqual(expect.objectContaining({
      allowed: false,
      reason: "quota-limits-invalid"
    }));
    expect(usageQuotaPublicReason("quota-limits-invalid")).not.toContain("{not-json");
  });

  it("reads bounded plan capabilities and clamps tenant side effects", () => {
    const env = quotaEnv({
      monthlyAnalysisLimit: 5,
      connectedRepositoryLimit: 2,
      savedSummaryLinksEnabled: false,
      markerCommentsEnabled: false,
      slackSummariesEnabled: false,
      structuredLlmVerifierEnabled: true
    });

    expect(readUsageQuotaLimits(env)?.[0]).toMatchObject({
      tenantId: "tenant_a",
      monthlyAnalysisLimit: 5,
      connectedRepositoryLimit: 2,
      savedSummaryLinksEnabled: false,
      markerCommentsEnabled: false,
      slackSummariesEnabled: false,
      structuredLlmVerifierEnabled: true
    });
    expect(readUsageQuotaPlanCapabilities({ tenantId: "tenant_a" }, env)).toEqual({
      enforced: true,
      configured: true,
      tenantId: "tenant_a",
      plan: "team",
      connectedRepositoryLimit: 2,
      savedSummaryLinksEnabled: false,
      markerCommentsEnabled: false,
      slackSummariesEnabled: false,
      structuredLlmVerifierEnabled: true
    });
    expect(clampTenantPlanSideEffects({
      tenantId: "tenant_a",
      saveReport: true,
      comment: true,
      slackSummary: true
    }, env)).toEqual({
      saveReport: false,
      comment: false
    });
  });

  it("treats malformed plan feature flags as invalid quota config", () => {
    const env = quotaEnv({
      monthlyAnalysisLimit: 5,
      savedSummaryLinksEnabled: "yes"
    });

    expect(readUsageQuotaLimits(env)).toBeNull();
    expect(readUsageQuotaPlanCapabilities({ tenantId: "tenant_a" }, env)).toEqual({
      enforced: true,
      configured: false,
      tenantId: "tenant_a",
      reason: "quota-limits-invalid"
    });
    expect(() => clampTenantPlanSideEffects({
      tenantId: "tenant_a",
      saveReport: true,
      comment: false
    }, env)).toThrow(UsageQuotaStoreError);
  });

  it("omits provider-looking values from tenant-facing plan labels", () => {
    for (const plan of [
      "cus_secret_should_not_leak",
      "sub_secret_should_not_leak",
      "price_secret_should_not_leak",
      "prod_secret_should_not_leak",
      "acct_secret_should_not_leak"
    ]) {
      const env = quotaEnv({
        monthlyAnalysisLimit: 5,
        plan
      });
      const capabilities = readUsageQuotaPlanCapabilities({ tenantId: "tenant_a" }, env);
      const serialized = JSON.stringify(capabilities);

      expect(capabilities.plan).toBeUndefined();
      expect(serialized).not.toContain(plan);
      expect(serialized).not.toContain("secret_should_not_leak");
      expect(serialized).not.toContain("subscription");
      expect(serialized).not.toContain("owner@example.com");
    }
  });

  it("requires configured tenant quota when enforcement is enabled", async () => {
    const env = quotaEnv({ monthlyAnalysisLimit: 1 });

    await expect(reserveUsageQuota({
      tenantId: "tenant_b",
      feature: "github_app_analysis",
      idempotencyKey: "tenant-b-key"
    }, env)).resolves.toEqual(expect.objectContaining({
      allowed: false,
      reason: "quota-limit-missing"
    }));
  });

  it("fails closed without durable storage unless memory mode is explicitly allowed", async () => {
    const env = {
      AGENTPROOF_USAGE_QUOTA_ENFORCEMENT_ENABLED: "true",
      AGENTPROOF_USAGE_QUOTA_LIMITS: JSON.stringify([
        {
          tenantId: "tenant_a",
          monthlyAnalysisLimit: 1,
          enabled: true
        }
      ])
    } as unknown as NodeJS.ProcessEnv;

    await expect(reserveUsageQuota({
      tenantId: "tenant_a",
      feature: "github_app_analysis",
      idempotencyKey: "first"
    }, env)).rejects.toThrow(UsageQuotaStoreError);
  });

  it("reserves in-memory quota once per idempotency key and blocks overage", async () => {
    const env = quotaEnv({
      monthlyAnalysisLimit: 1,
      AGENTPROOF_USAGE_QUOTA_ALLOW_MEMORY: "true"
    });
    const first = await reserveUsageQuota({
      tenantId: "tenant_a",
      feature: "github_app_analysis",
      idempotencyKey: "first"
    }, env);
    const duplicate = await reserveUsageQuota({
      tenantId: "tenant_a",
      feature: "github_app_analysis",
      idempotencyKey: "first"
    }, env);
    const second = await reserveUsageQuota({
      tenantId: "tenant_a",
      feature: "github_app_analysis",
      idempotencyKey: "second"
    }, env);

    expect(first).toEqual(expect.objectContaining({
      allowed: true,
      store: "memory",
      used: 1,
      remaining: 0
    }));
    expect(duplicate).toEqual(expect.objectContaining({
      allowed: true,
      duplicate: true,
      used: 1,
      remaining: 0
    }));
    expect(second).toEqual(expect.objectContaining({
      allowed: false,
      reason: "quota-exceeded",
      used: 1,
      remaining: 0
    }));
  });

  it("reads in-memory quota status without consuming quota", async () => {
    const env = quotaEnv({
      monthlyAnalysisLimit: 2,
      AGENTPROOF_USAGE_QUOTA_ALLOW_MEMORY: "true"
    });
    await reserveUsageQuota({
      tenantId: "tenant_a",
      feature: "github_app_analysis",
      idempotencyKey: "first",
      now: new Date("2026-06-30T00:00:00Z")
    }, env);

    const firstStatus = await readUsageQuotaStatus({
      tenantId: "tenant_a",
      feature: "github_app_analysis",
      now: new Date("2026-06-30T12:00:00Z")
    }, env);
    const secondStatus = await readUsageQuotaStatus({
      tenantId: "tenant_a",
      feature: "github_app_analysis",
      now: new Date("2026-06-30T12:00:00Z")
    }, env);

    expect(firstStatus).toEqual({
      enforced: true,
      configured: true,
      store: "memory",
      tenantId: "tenant_a",
      feature: "github_app_analysis",
      period: "2026-06",
      plan: "team",
      limit: 2,
      used: 1,
      remaining: 1
    });
    expect(secondStatus).toEqual(firstStatus);
  });

  it("returns bounded quota status when enforcement is disabled or tenant quota is missing", async () => {
    const disabled = await readUsageQuotaStatus({
      tenantId: "tenant_a",
      feature: "github_app_analysis",
      now: new Date("2026-06-30T00:00:00Z")
    }, {} as NodeJS.ProcessEnv);
    const missing = await readUsageQuotaStatus({
      tenantId: "tenant_b",
      feature: "github_app_analysis",
      now: new Date("2026-06-30T00:00:00Z")
    }, quotaEnv({
      monthlyAnalysisLimit: 1,
      AGENTPROOF_USAGE_QUOTA_ALLOW_MEMORY: "true"
    }));

    expect(disabled).toEqual(expect.objectContaining({
      enforced: false,
      configured: false,
      store: "none",
      tenantId: "tenant_a",
      period: "2026-06",
      reason: "quota-disabled"
    }));
    expect(missing).toEqual(expect.objectContaining({
      enforced: true,
      configured: false,
      store: "none",
      tenantId: "tenant_b",
      reason: "quota-limit-missing"
    }));
  });

  it("reserves Supabase quota through an atomic RPC without storing raw idempotency keys", async () => {
    const env = quotaEnv({
      monthlyAnalysisLimit: 2,
      AGENTPROOF_USAGE_SUPABASE_URL: "https://agentproof-test.supabase.co",
      AGENTPROOF_USAGE_SUPABASE_SERVICE_ROLE_KEY: "service-role-secret",
      AGENTPROOF_USAGE_RECORDS_TABLE: "usage_records_test",
      AGENTPROOF_USAGE_RESERVATION_RPC: "reserve_usage_quota_test"
    });
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      if (init?.method === "POST" && url.endsWith("/rest/v1/rpc/reserve_usage_quota_test")) {
        return Response.json({ allowed: true, duplicate: false, used: 1 });
      }

      return new Response(null, { status: 500 });
    });
    global.fetch = fetchMock as typeof fetch;

    const result = await reserveUsageQuota({
      tenantId: "tenant_a",
      feature: "github_app_analysis",
      idempotencyKey: "raw-idempotency-key-should-not-store",
      now: new Date("2026-06-30T00:00:00Z")
    }, env);
    const postBody = JSON.parse(String(fetchMock.mock.calls[0][1]?.body));
    const serialized = JSON.stringify(postBody);

    expect(result).toEqual(expect.objectContaining({
      allowed: true,
      store: "supabase",
      period: "2026-06",
      used: 1,
      remaining: 1
    }));
    expect(String(fetchMock.mock.calls[0][0])).toBe(
      "https://agentproof-test.supabase.co/rest/v1/rpc/reserve_usage_quota_test"
    );
    expect(postBody).toEqual(expect.objectContaining({
      p_tenant_id: "tenant_a",
      p_period: "2026-06",
      p_feature: "github_app_analysis",
      p_idempotency_key_hash: expect.stringMatching(/^[a-f0-9]{64}$/),
      p_records_table: "usage_records_test"
    }));
    expect(serialized).not.toContain("raw-idempotency-key");
    expect(serialized).not.toContain("service-role-secret");
  });

  it("reads Supabase usage status from count headers without fetching raw records", async () => {
    const env = quotaEnv({
      monthlyAnalysisLimit: 10,
      AGENTPROOF_USAGE_SUPABASE_URL: "https://agentproof-test.supabase.co",
      AGENTPROOF_USAGE_SUPABASE_SERVICE_ROLE_KEY: "service-role-secret",
      AGENTPROOF_USAGE_RECORDS_TABLE: "usage_records_test"
    });
    const fetchMock = vi.fn(async (_url: string | URL, _init?: RequestInit) => new Response(null, {
      status: 200,
      headers: { "content-range": "0-0/3" }
    }));
    global.fetch = fetchMock as typeof fetch;

    const result = await readUsageQuotaStatus({
      tenantId: "tenant_a",
      feature: "github_app_analysis",
      now: new Date("2026-06-30T00:00:00Z")
    }, env);
    const [url, init] = fetchMock.mock.calls[0];

    expect(result).toEqual({
      enforced: true,
      configured: true,
      store: "supabase",
      tenantId: "tenant_a",
      feature: "github_app_analysis",
      period: "2026-06",
      plan: "team",
      limit: 10,
      used: 3,
      remaining: 7
    });
    expect(String(url)).toContain("https://agentproof-test.supabase.co/rest/v1/usage_records_test?");
    expect(String(url)).toContain("tenant_id=eq.tenant_a");
    expect(String(url)).not.toContain("service-role-secret");
    expect(init?.method).toBe("HEAD");
    expect(init?.body).toBeUndefined();
    expect(init?.headers).toEqual(expect.objectContaining({
      Prefer: "count=exact",
      Range: "0-0"
    }));
  });

  it("throws a bounded store error when Supabase usage status count is unavailable", async () => {
    const env = quotaEnv({
      monthlyAnalysisLimit: 10,
      AGENTPROOF_USAGE_SUPABASE_URL: "https://agentproof-test.supabase.co",
      AGENTPROOF_USAGE_SUPABASE_SERVICE_ROLE_KEY: "service-role-secret"
    });
    global.fetch = vi.fn(async () => new Response(null, { status: 500 })) as typeof fetch;

    await expect(readUsageQuotaStatus({
      tenantId: "tenant_a",
      feature: "github_app_analysis"
    }, env)).rejects.toThrow(UsageQuotaStoreError);
  });

  it("throws a bounded store error when Supabase quota reservation fails", async () => {
    const env = quotaEnv({
      monthlyAnalysisLimit: 1,
      AGENTPROOF_USAGE_SUPABASE_URL: "https://agentproof-test.supabase.co",
      AGENTPROOF_USAGE_SUPABASE_SERVICE_ROLE_KEY: "service-role-secret"
    });
    global.fetch = vi.fn(async () => new Response("nope", { status: 500 })) as typeof fetch;

    await expect(reserveUsageQuota({
      tenantId: "tenant_a",
      feature: "github_app_analysis",
      idempotencyKey: "first"
    }, env)).rejects.toThrow(UsageQuotaStoreError);
  });
});

describe("tenant analysis limit", () => {
  const originalFetch = global.fetch;
  const testEnv = (values: Record<string, string> = {}) => ({ NODE_ENV: "test", ...values }) as unknown as NodeJS.ProcessEnv;
  const at = (iso: string) => new Date(iso);
  const target = (head: string) => tenantAnalysisTargetKey("acme/repo", 7, head);

  afterEach(() => {
    clearUsageQuotaForTests();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    global.fetch = originalFetch;
  });

  it("refuses the same PR version inside the repeat window and allows it after", async () => {
    const env = testEnv();
    const first = await reserveTenantAnalysisLimit({ tenantId: "tenant_a", key: target("a".repeat(40)), repeat: "block", now: at("2026-12-14T10:01:00Z") }, env);
    const repeat = await reserveTenantAnalysisLimit({ tenantId: "tenant_a", key: target("a".repeat(40)), repeat: "block", now: at("2026-12-14T10:05:00Z") }, env);
    const otherTenant = await reserveTenantAnalysisLimit({ tenantId: "tenant_b", key: target("a".repeat(40)), repeat: "block", now: at("2026-12-14T10:05:00Z") }, env);
    const later = await reserveTenantAnalysisLimit({ tenantId: "tenant_a", key: target("a".repeat(40)), repeat: "block", now: at("2026-12-14T10:11:00Z") }, env);

    expect(first).toMatchObject({ allowed: true, enforced: true, store: "memory" });
    expect(repeat).toMatchObject({ allowed: false, reason: "recently-requested", retryAfterSeconds: 300 });
    expect(otherTenant.allowed).toBe(true);
    expect(later.allowed).toBe(true);
  });

  it("enforces the default daily limit per tenant and resets on the next UTC day", async () => {
    const env = testEnv();
    for (let index = 0; index < 10; index += 1) {
      await expect(reserveTenantAnalysisLimit({ tenantId: "tenant_a", key: target(String(index).padStart(40, "0")), repeat: "block", now: at("2026-12-14T23:00:00Z") }, env))
        .resolves.toMatchObject({ allowed: true });
    }
    const blocked = await reserveTenantAnalysisLimit({ tenantId: "tenant_a", key: target("f".repeat(40)), repeat: "block", now: at("2026-12-14T23:00:00Z") }, env);
    const nextDay = await reserveTenantAnalysisLimit({ tenantId: "tenant_a", key: target("f".repeat(40)), repeat: "block", now: at("2026-12-15T00:00:01Z") }, env);

    expect(blocked).toMatchObject({ allowed: false, reason: "daily-limit", limit: 10, retryAfterSeconds: 3600 });
    expect(nextDay.allowed).toBe(true);
  });

  it("enforces the monthly limit across days, with a plan quota replacing the default", async () => {
    const env = testEnv({ AGENTPROOF_TENANT_ANALYSIS_MONTHLY_LIMIT: "2" });
    await reserveTenantAnalysisLimit({ tenantId: "tenant_a", key: target("1".repeat(40)), repeat: "block", now: at("2026-12-01T00:00:00Z") }, env);
    await reserveTenantAnalysisLimit({ tenantId: "tenant_a", key: target("2".repeat(40)), repeat: "block", now: at("2026-12-02T00:00:00Z") }, env);
    await expect(reserveTenantAnalysisLimit({ tenantId: "tenant_a", key: target("3".repeat(40)), repeat: "block", now: at("2026-12-03T00:00:00Z") }, env))
      .resolves.toMatchObject({ allowed: false, reason: "monthly-limit", limit: 2 });

    const planned = { ...quotaEnv({ monthlyAnalysisLimit: 3 }), NODE_ENV: "test", AGENTPROOF_TENANT_ANALYSIS_MONTHLY_LIMIT: "2" } as unknown as NodeJS.ProcessEnv;
    await expect(reserveTenantAnalysisLimit({ tenantId: "tenant_a", key: target("4".repeat(40)), repeat: "block", now: at("2026-12-03T00:00:00Z") }, planned))
      .resolves.toMatchObject({ allowed: true });
  });

  it("lets webhook redeliveries for one head share a single slot", async () => {
    const env = testEnv({ AGENTPROOF_TENANT_ANALYSIS_DAILY_LIMIT: "1" });
    const key = "tenant_a:321:100:7:" + "a".repeat(40);
    const now = at("2026-12-14T10:00:00Z");

    await expect(reserveTenantAnalysisLimit({ tenantId: "tenant_a", key, repeat: "idempotent", now }, env)).resolves.toMatchObject({ allowed: true });
    await expect(reserveTenantAnalysisLimit({ tenantId: "tenant_a", key, repeat: "idempotent", now }, env)).resolves.toMatchObject({ allowed: true });
    await expect(reserveTenantAnalysisLimit({ tenantId: "tenant_a", key: key + "b", repeat: "idempotent", now }, env))
      .resolves.toMatchObject({ allowed: false, reason: "daily-limit" });
  });

  it("fails closed without a durable store in production and for invalid settings", async () => {
    const input = { tenantId: "tenant_a", key: target("a".repeat(40)), repeat: "block" as const };
    await expect(reserveTenantAnalysisLimit(input, { NODE_ENV: "production" } as unknown as NodeJS.ProcessEnv)).rejects.toBeInstanceOf(UsageQuotaStoreError);
    await expect(reserveTenantAnalysisLimit(input, testEnv({ AGENTPROOF_TENANT_ANALYSIS_DAILY_LIMIT: "ten" }))).rejects.toBeInstanceOf(UsageQuotaStoreError);
    await expect(reserveTenantAnalysisLimit({ ...input, tenantId: "" }, testEnv())).rejects.toBeInstanceOf(UsageQuotaStoreError);
    await expect(reserveTenantAnalysisLimit(input, { NODE_ENV: "production", AGENTPROOF_TENANT_ANALYSIS_LIMIT_DISABLED: "true" } as unknown as NodeJS.ProcessEnv))
      .resolves.toEqual({ allowed: true, enforced: false, store: "none" });
  });

  it("reserves daily then monthly rows through the existing usage RPC on the shared Supabase store", async () => {
    const bodies: Array<Record<string, unknown>> = [];
    const fetchMock = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      expect(String(url)).toBe("https://control.supabase.co/rest/v1/rpc/agentproof_reserve_usage_quota");
      const body = JSON.parse(String(init?.body));
      bodies.push(body);
      return Response.json(body.p_period.length === 10
        ? { allowed: true, duplicate: false, used: 1 }
        : { allowed: false, reason: "quota-exceeded", used: 50 });
    });
    vi.stubGlobal("fetch", fetchMock);
    const env = { NODE_ENV: "production", SUPABASE_URL: "https://control.supabase.co/", SUPABASE_SERVICE_ROLE_KEY: "service-role-secret" } as unknown as NodeJS.ProcessEnv;

    const decision = await reserveTenantAnalysisLimit({ tenantId: "tenant_a", key: target("a".repeat(40)), repeat: "block", now: at("2026-12-14T10:00:00Z") }, env);

    expect(decision).toMatchObject({ allowed: false, store: "supabase", reason: "monthly-limit", limit: 50 });
    expect(bodies.map((body) => [body.p_period, body.p_limit, body.p_feature, body.p_records_table])).toEqual([
      ["2026-12-14", 10, "github_app_analysis", "agentproof_usage_records"],
      ["2026-12", 50, "github_app_analysis", "agentproof_usage_records"]
    ]);
    expect(bodies[0].p_idempotency_key_hash).toBe(bodies[1].p_idempotency_key_hash);
    expect(JSON.stringify(bodies)).not.toContain("acme/repo");
  });

  it("refuses a repeat reported by the durable store and fails closed on store errors", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ allowed: true, duplicate: true, used: 3 })));
    const env = { SUPABASE_URL: "https://control.supabase.co", SUPABASE_SERVICE_ROLE_KEY: "key" } as unknown as NodeJS.ProcessEnv;
    await expect(reserveTenantAnalysisLimit({ tenantId: "tenant_a", key: target("a".repeat(40)), repeat: "block" }, env))
      .resolves.toMatchObject({ allowed: false, reason: "recently-requested" });

    vi.stubGlobal("fetch", vi.fn(async () => new Response("missing", { status: 404 })));
    await expect(reserveTenantAnalysisLimit({ tenantId: "tenant_a", key: target("a".repeat(40)), repeat: "block" }, env))
      .rejects.toBeInstanceOf(UsageQuotaStoreError);
  });

  it("renders closed ko/en messages without tenant or repository details", () => {
    expect(tenantAnalysisLimitMessage({ reason: "daily-limit", limit: 10 }, "ko")).toContain("오늘 분석 한도(10회)");
    expect(tenantAnalysisLimitMessage({ reason: "monthly-limit", limit: 50 }, "en")).toContain("this month's analysis limit (50)");
    expect(tenantAnalysisLimitMessage({ reason: "recently-requested", retryAfterSeconds: 61 }, "en")).toContain("about 2 min");
    expect(tenantAnalysisLimitMessage({ reason: "recently-requested", retryAfterSeconds: 61 }, "ko")).toContain("약 2분");
  });
});

function quotaEnv(values: Record<string, unknown>): NodeJS.ProcessEnv {
  const limitOverrides = Object.fromEntries(Object.entries(values).filter(([key]) =>
    !key.startsWith("AGENTPROOF_") && key !== "monthlyAnalysisLimit"
  ));

  return {
    AGENTPROOF_USAGE_QUOTA_ENFORCEMENT_ENABLED: "true",
    AGENTPROOF_USAGE_QUOTA_LIMITS: JSON.stringify([
      {
        tenantId: "tenant_a",
        monthlyAnalysisLimit: values.monthlyAnalysisLimit ?? 1,
        enabled: values.enabled ?? true,
        plan: "team",
        ...limitOverrides
      }
    ]),
    ...Object.fromEntries(Object.entries(values).filter(([key]) => key.startsWith("AGENTPROOF_")))
  } as unknown as NodeJS.ProcessEnv;
}
