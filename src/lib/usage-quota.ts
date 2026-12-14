import { createHash } from "crypto";
import { getControlPlaneSupabaseEnv } from "./control-plane-supabase";
import { redactSecrets } from "./redact";

export const DEFAULT_USAGE_RECORDS_TABLE = "agentproof_usage_records";
export const DEFAULT_USAGE_RESERVATION_RPC = "agentproof_reserve_usage_quota";
export const USAGE_QUOTA_LIMITS_ENV = "AGENTPROOF_USAGE_QUOTA_LIMITS";

export type UsageQuotaFeature = "github_app_analysis";
export type UsageQuotaDenyReason =
  | "quota-disabled"
  | "quota-limits-invalid"
  | "quota-tenant-missing"
  | "quota-limit-missing"
  | "quota-exceeded";

export interface UsageQuotaLimit {
  tenantId: string;
  monthlyAnalysisLimit: number;
  enabled: boolean;
  plan?: string;
  connectedRepositoryLimit?: number;
  savedSummaryLinksEnabled: boolean;
  markerCommentsEnabled: boolean;
  slackSummariesEnabled: boolean;
  structuredLlmVerifierEnabled: boolean;
}

export interface UsageQuotaReservationInput {
  tenantId?: string;
  feature: UsageQuotaFeature;
  idempotencyKey: string;
  now?: Date;
}

export interface UsageQuotaReservation {
  allowed: boolean;
  enforced: boolean;
  store: "memory" | "supabase" | "none";
  tenantId?: string;
  feature: UsageQuotaFeature;
  period?: string;
  limit?: number;
  used?: number;
  remaining?: number;
  duplicate?: boolean;
  reason?: UsageQuotaDenyReason;
}

export interface UsageQuotaStatus {
  enforced: boolean;
  configured: boolean;
  store: "memory" | "supabase" | "none";
  tenantId?: string;
  feature: UsageQuotaFeature;
  period: string;
  plan?: string;
  limit?: number;
  used?: number;
  remaining?: number;
  reason?: UsageQuotaDenyReason | "quota-store-unavailable";
}

export interface UsageQuotaPlanCapabilities {
  enforced: boolean;
  configured: boolean;
  tenantId?: string;
  plan?: string;
  connectedRepositoryLimit?: number;
  savedSummaryLinksEnabled?: boolean;
  markerCommentsEnabled?: boolean;
  slackSummariesEnabled?: boolean;
  structuredLlmVerifierEnabled?: boolean;
  reason?: UsageQuotaDenyReason;
}

export interface TenantUsageRecordCount {
  count: number;
  store: "none" | "memory" | "supabase";
  durable: boolean;
  configured: boolean;
  disabled?: boolean;
}

interface UsageQuotaLimitInput {
  tenantId?: unknown;
  monthlyAnalysisLimit?: unknown;
  enabled?: unknown;
  plan?: unknown;
  connectedRepositoryLimit?: unknown;
  savedSummaryLinksEnabled?: unknown;
  markerCommentsEnabled?: unknown;
  slackSummariesEnabled?: unknown;
  structuredLlmVerifierEnabled?: unknown;
}

interface UsageQuotaStoreConfig {
  url: string;
  serviceRoleKey: string;
  recordsTable: string;
  reservationRpc: string;
}

interface SupabaseUsageQuotaRpcResult {
  allowed?: unknown;
  duplicate?: unknown;
  used?: unknown;
  reason?: unknown;
}

type GlobalWithUsageQuota = typeof globalThis & {
  __agentproofUsageQuotaRecords?: Map<string, Set<string>>;
};

export class UsageQuotaStoreError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UsageQuotaStoreError";
  }
}

export interface TenantPlanSideEffectsInput {
  tenantId?: string | null;
  saveReport: boolean;
  comment: boolean;
  slackSummary?: boolean;
}

export interface TenantPlanSideEffects {
  saveReport: boolean;
  comment: boolean;
  slackSummary?: boolean;
}

export function assertTenantPlanAllowsGitHubAppAnalysis(
  input: { tenantId?: unknown },
  env = process.env
): void {
  if (!truthy(env.AGENTPROOF_USAGE_QUOTA_ENFORCEMENT_ENABLED)) return;

  const tenantId = normalizeTenantId(input.tenantId);
  if (!tenantId) {
    throw new UsageQuotaStoreError("Tenant plan analysis gate requires a tenant id.");
  }

  const limits = readUsageQuotaLimits(env);
  if (!limits) {
    throw new UsageQuotaStoreError("Tenant plan analysis limits are invalid.");
  }

  const limit = limits.find((item) => item.tenantId === tenantId && item.enabled);
  if (!limit) {
    throw new UsageQuotaStoreError("Tenant plan analysis limits are not configured.");
  }

  if (limit.monthlyAnalysisLimit <= 0) {
    throw new UsageQuotaStoreError("Tenant plan monthly analysis quota is not available.");
  }
}

export async function reserveUsageQuota(
  input: UsageQuotaReservationInput,
  env = process.env
): Promise<UsageQuotaReservation> {
  const period = usageQuotaPeriod(input.now ?? new Date());
  const tenantId = input.tenantId ? normalizeTenantId(input.tenantId) : undefined;

  if (!truthy(env.AGENTPROOF_USAGE_QUOTA_ENFORCEMENT_ENABLED)) {
    return {
      allowed: true,
      enforced: false,
      store: "none",
      tenantId,
      feature: input.feature,
      period,
      reason: "quota-disabled"
    };
  }

  if (!tenantId) {
    return denied(input, {
      store: "none",
      period,
      reason: "quota-tenant-missing"
    });
  }

  const limits = readUsageQuotaLimits(env);
  if (!limits) {
    return denied(input, {
      store: "none",
      tenantId,
      period,
      reason: "quota-limits-invalid"
    });
  }

  const limit = limits.find((item) => item.tenantId === tenantId && item.enabled);
  if (!limit) {
    return denied(input, {
      store: "none",
      tenantId,
      period,
      reason: "quota-limit-missing"
    });
  }

  const config = getUsageQuotaStoreConfig(env);
  if (config) {
    return reserveSupabaseUsageQuota(config, input, limit, period);
  }

  if (!truthy(env.AGENTPROOF_USAGE_QUOTA_ALLOW_MEMORY)) {
    throw new UsageQuotaStoreError("Usage quota durable store is not configured.");
  }

  return reserveMemoryUsageQuota(input, limit, period);
}

export const TENANT_ANALYSIS_DAILY_LIMIT_DEFAULT = 10;
export const TENANT_ANALYSIS_MONTHLY_LIMIT_DEFAULT = 50;
export const TENANT_ANALYSIS_REPEAT_WINDOW_MINUTES_DEFAULT = 10;

export type TenantAnalysisLimitReason = "daily-limit" | "monthly-limit" | "recently-requested";

export interface TenantAnalysisLimitInput {
  tenantId: string;
  /** Server-derived target identity; never a client-supplied request id. */
  key: string;
  /** "block" refuses the same key inside the repeat window; "idempotent" lets redeliveries share one slot. */
  repeat: "block" | "idempotent";
  now?: Date;
}

export interface TenantAnalysisLimitDecision {
  allowed: boolean;
  enforced: boolean;
  store: "memory" | "supabase" | "none";
  reason?: TenantAnalysisLimitReason;
  limit?: number;
  retryAfterSeconds?: number;
}

interface UsageRecordReservation {
  allowed: boolean;
  duplicate: boolean;
}

/** Server-derived identity of one PR version, shared by every interactive analysis path. */
export function tenantAnalysisTargetKey(repository: string | number, pullRequestNumber: number, headSha: string | undefined): string {
  return `analysis-target:${String(repository).toLowerCase()}:${pullRequestNumber}:${(headSha ?? "unknown-head").toLowerCase()}`;
}

/**
 * Per-tenant daily and monthly analysis limit, enforced before any paid call.
 * It reuses the usage-record table and atomic reservation RPC of reserveUsageQuota:
 * daily rows use a YYYY-MM-DD period and monthly rows share the YYYY-MM period.
 */
export async function reserveTenantAnalysisLimit(
  input: TenantAnalysisLimitInput,
  env = process.env
): Promise<TenantAnalysisLimitDecision> {
  if (truthy(env.AGENTPROOF_TENANT_ANALYSIS_LIMIT_DISABLED)) {
    return { allowed: true, enforced: false, store: "none" };
  }

  const tenantId = normalizeTenantId(input.tenantId);
  if (!tenantId || !input.key) {
    throw new UsageQuotaStoreError("Tenant analysis limit requires a tenant and target.");
  }

  const settings = readTenantAnalysisLimitSettings(tenantId, env);
  const now = input.now ?? new Date();
  const windowMs = settings.repeatWindowMinutes * 60_000;
  const bucket = Math.floor(now.getTime() / windowMs);
  const key = input.repeat === "block"
    ? `${input.key}:repeat:${settings.repeatWindowMinutes}:${bucket}`
    : input.key;
  const store = resolveTenantAnalysisLimitStore(env);
  const reserve = (period: string, limit: number) => store.config
    ? reserveSupabaseUsageRecord(store.config, tenantId, period, key, limit, now)
    : reserveMemoryUsageRecord(tenantId, period, key, limit);
  const storeName = store.config ? "supabase" : "memory";

  const daily = await reserve(usageQuotaDay(now), settings.daily);
  if (daily.duplicate && input.repeat === "block") {
    return {
      allowed: false,
      enforced: true,
      store: storeName,
      reason: "recently-requested",
      retryAfterSeconds: Math.max(1, Math.ceil(((bucket + 1) * windowMs - now.getTime()) / 1000))
    };
  }
  if (!daily.allowed) {
    const nextDay = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1);
    return {
      allowed: false,
      enforced: true,
      store: storeName,
      reason: "daily-limit",
      limit: settings.daily,
      retryAfterSeconds: Math.max(1, Math.ceil((nextDay - now.getTime()) / 1000))
    };
  }

  const monthly = await reserve(usageQuotaPeriod(now), settings.monthly);
  if (!monthly.allowed) {
    return { allowed: false, enforced: true, store: storeName, reason: "monthly-limit", limit: settings.monthly };
  }

  return { allowed: true, enforced: true, store: storeName };
}

/** Closed public text for a refused analysis; no tenant, repository, usage count or store detail. */
export function tenantAnalysisLimitMessage(
  decision: Pick<TenantAnalysisLimitDecision, "reason" | "limit" | "retryAfterSeconds">,
  language: "en" | "ko"
): string {
  const minutes = Math.max(1, Math.ceil((decision.retryAfterSeconds ?? 60) / 60));
  const limit = decision.limit ?? 0;
  if (decision.reason === "recently-requested") {
    return language === "ko"
      ? `같은 PR 버전의 분석을 방금 요청했습니다. 약 ${minutes}분 뒤에 다시 시도하세요. 기존 보고서는 그대로 볼 수 있습니다.`
      : `This PR version was just submitted for analysis. Try again in about ${minutes} min. Existing reports remain available.`;
  }
  if (decision.reason === "daily-limit") {
    return language === "ko"
      ? `오늘 분석 한도(${limit}회)에 도달했습니다. 한도는 UTC 0시(한국 오전 9시)에 초기화됩니다. 기존 보고서는 그대로 볼 수 있습니다.`
      : `Your account reached today's analysis limit (${limit}). It resets at 00:00 UTC. Existing reports remain available.`;
  }
  if (decision.reason === "monthly-limit") {
    return language === "ko"
      ? `이번 달 분석 한도(${limit}회)에 도달했습니다. 기존 보고서는 그대로 볼 수 있습니다.`
      : `Your account reached this month's analysis limit (${limit}). Existing reports remain available.`;
  }
  return tenantAnalysisLimitUnavailableMessage(language);
}

export function tenantAnalysisLimitUnavailableMessage(language: "en" | "ko"): string {
  return language === "ko"
    ? "분석 한도를 확인하지 못해 분석을 시작하지 않았습니다. 잠시 후 다시 시도하세요."
    : "Analysis limits could not be checked, so no analysis was started. Try again shortly.";
}

function readTenantAnalysisLimitSettings(tenantId: string, env: NodeJS.ProcessEnv) {
  const daily = envLimit(env.AGENTPROOF_TENANT_ANALYSIS_DAILY_LIMIT, TENANT_ANALYSIS_DAILY_LIMIT_DEFAULT, 0, 1_000_000);
  let monthly = envLimit(env.AGENTPROOF_TENANT_ANALYSIS_MONTHLY_LIMIT, TENANT_ANALYSIS_MONTHLY_LIMIT_DEFAULT, 0, 1_000_000);
  const repeatWindowMinutes = envLimit(
    env.AGENTPROOF_TENANT_ANALYSIS_REPEAT_WINDOW_MINUTES,
    TENANT_ANALYSIS_REPEAT_WINDOW_MINUTES_DEFAULT,
    1,
    1440
  );

  if (truthy(env.AGENTPROOF_USAGE_QUOTA_ENFORCEMENT_ENABLED)) {
    const limits = readUsageQuotaLimits(env);
    if (!limits) throw new UsageQuotaStoreError("Usage quota configuration is invalid.");
    // A plan-specific monthly quota replaces the default for that tenant.
    const planned = limits.find((item) => item.tenantId === tenantId && item.enabled);
    if (planned) monthly = planned.monthlyAnalysisLimit;
  }

  return { daily, monthly, repeatWindowMinutes };
}

function envLimit(raw: string | undefined, fallback: number, min: number, max: number): number {
  if (raw === undefined || raw.trim() === "") return fallback;
  const value = Number(raw.trim());
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new UsageQuotaStoreError("Tenant analysis limit configuration is invalid.");
  }
  return value;
}

function resolveTenantAnalysisLimitStore(env: NodeJS.ProcessEnv): { config: UsageQuotaStoreConfig | null } {
  const usageConfig = getUsageQuotaStoreConfig(env);
  if (usageConfig) return { config: usageConfig };

  const shared = getControlPlaneSupabaseEnv(env);
  if (shared.url && shared.serviceRoleKey) {
    return {
      config: {
        url: trimTrailingSlash(shared.url),
        serviceRoleKey: shared.serviceRoleKey,
        recordsTable: env.AGENTPROOF_USAGE_RECORDS_TABLE || DEFAULT_USAGE_RECORDS_TABLE,
        reservationRpc: env.AGENTPROOF_USAGE_RESERVATION_RPC || DEFAULT_USAGE_RESERVATION_RPC
      }
    };
  }

  // Process memory cannot bound cost across serverless instances.
  if (env.NODE_ENV === "production") {
    throw new UsageQuotaStoreError("Tenant analysis limit durable store is not configured.");
  }

  return { config: null };
}

function reserveMemoryUsageRecord(tenantId: string, period: string, key: string, limit: number): UsageRecordReservation {
  const hash = hashQuotaKey(key);
  const storeKey = `${tenantId}:${period}:github_app_analysis`;
  const records = usageQuotaMemoryStore().get(storeKey) ?? new Set<string>();
  usageQuotaMemoryStore().set(storeKey, records);

  if (records.has(hash)) return { allowed: true, duplicate: true };
  if (records.size >= limit) return { allowed: false, duplicate: false };
  records.add(hash);
  return { allowed: true, duplicate: false };
}

async function reserveSupabaseUsageRecord(
  config: UsageQuotaStoreConfig,
  tenantId: string,
  period: string,
  key: string,
  limit: number,
  now: Date
): Promise<UsageRecordReservation> {
  const feature: UsageQuotaFeature = "github_app_analysis";
  const idempotencyHash = hashQuotaKey(key);
  const response = await supabaseUsageRpcFetch(config, {
    p_id: usageRecordId(tenantId, period, feature, idempotencyHash),
    p_tenant_id: tenantId,
    p_period: period,
    p_feature: feature,
    p_idempotency_key_hash: idempotencyHash,
    p_limit: limit,
    p_created_at: now.toISOString(),
    p_records_table: config.recordsTable
  });

  if (!response.ok) {
    throw new UsageQuotaStoreError(`Tenant analysis limit reservation failed with status ${response.status}.`);
  }

  const result = await parseSupabaseUsageQuotaRpcResult(response);
  if (normalizeUsageCount(result.used) === null) {
    throw new UsageQuotaStoreError("Tenant analysis limit reservation returned invalid usage count.");
  }
  if (result.allowed === true) return { allowed: true, duplicate: result.duplicate === true };
  if (result.reason === "quota-exceeded") return { allowed: false, duplicate: false };

  throw new UsageQuotaStoreError("Tenant analysis limit reservation returned invalid result.");
}

function usageQuotaDay(now: Date): string {
  return `${usageQuotaPeriod(now)}-${String(now.getUTCDate()).padStart(2, "0")}`;
}

export function readUsageQuotaLimits(env = process.env): UsageQuotaLimit[] | null {
  const raw = env[USAGE_QUOTA_LIMITS_ENV];
  if (!raw?.trim()) return [];

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }

  if (!Array.isArray(parsed)) return null;

  const limits: UsageQuotaLimit[] = [];
  for (const item of parsed) {
    if (!item || typeof item !== "object" || Array.isArray(item)) return null;
    const limit = normalizeUsageQuotaLimit(item as UsageQuotaLimitInput);
    if (!limit) return null;
    limits.push(limit);
  }

  return limits.slice(0, 500);
}

export function clampTenantPlanSideEffects(
  input: TenantPlanSideEffectsInput,
  env = process.env
): TenantPlanSideEffects {
  const requested = {
    saveReport: input.saveReport,
    comment: input.comment,
    ...(input.slackSummary === true ? { slackSummary: true } : {})
  };

  if (!hasRequestedSideEffect(requested) || !truthy(env.AGENTPROOF_USAGE_QUOTA_ENFORCEMENT_ENABLED)) {
    return requested;
  }

  const tenantId = input.tenantId ? normalizeTenantId(input.tenantId) : undefined;
  if (!tenantId) {
    throw new UsageQuotaStoreError("Tenant plan side-effect gate requires a tenant id.");
  }

  const limits = readUsageQuotaLimits(env);
  if (!limits) {
    throw new UsageQuotaStoreError("Tenant plan side-effect limits are invalid.");
  }

  const limit = limits.find((item) => item.tenantId === tenantId && item.enabled);
  if (!limit) {
    throw new UsageQuotaStoreError("Tenant plan side-effect limits are not configured.");
  }

  return {
    saveReport: requested.saveReport && limit.savedSummaryLinksEnabled,
    comment: requested.comment && limit.markerCommentsEnabled,
    ...(requested.slackSummary && limit.slackSummariesEnabled ? { slackSummary: true } : {})
  };
}

export function readUsageQuotaPlanCapabilities(
  input: { tenantId?: unknown },
  env = process.env
): UsageQuotaPlanCapabilities {
  const tenantId = normalizeTenantId(input.tenantId);

  if (!truthy(env.AGENTPROOF_USAGE_QUOTA_ENFORCEMENT_ENABLED)) {
    return {
      enforced: false,
      configured: false,
      tenantId: tenantId ?? undefined,
      reason: "quota-disabled"
    };
  }

  if (!tenantId) {
    return {
      enforced: true,
      configured: false,
      reason: "quota-tenant-missing"
    };
  }

  const limits = readUsageQuotaLimits(env);
  if (!limits) {
    return {
      enforced: true,
      configured: false,
      tenantId,
      reason: "quota-limits-invalid"
    };
  }

  const limit = limits.find((item) => item.tenantId === tenantId && item.enabled);
  if (!limit) {
    return {
      enforced: true,
      configured: false,
      tenantId,
      reason: "quota-limit-missing"
    };
  }

  return {
    enforced: true,
    configured: true,
    tenantId: limit.tenantId,
    plan: limit.plan,
    connectedRepositoryLimit: limit.connectedRepositoryLimit,
    savedSummaryLinksEnabled: limit.savedSummaryLinksEnabled,
    markerCommentsEnabled: limit.markerCommentsEnabled,
    slackSummariesEnabled: limit.slackSummariesEnabled,
    structuredLlmVerifierEnabled: limit.structuredLlmVerifierEnabled
  };
}

export function usageQuotaPublicReason(reason: UsageQuotaDenyReason | undefined): string {
  if (reason === "quota-exceeded") {
    return "Tenant monthly PR analysis quota has been reached.";
  }

  if (reason === "quota-limit-missing") {
    return "Tenant quota is not configured for GitHub App analysis.";
  }

  if (reason === "quota-limits-invalid") {
    return "Usage quota configuration is invalid.";
  }

  if (reason === "quota-tenant-missing") {
    return "Tenant context is required before quota-protected analysis can run.";
  }

  return "Usage quota enforcement is disabled.";
}

export async function readUsageQuotaStatus(
  input: { tenantId?: unknown; feature: UsageQuotaFeature; now?: Date },
  env = process.env
): Promise<UsageQuotaStatus> {
  const period = usageQuotaPeriod(input.now ?? new Date());
  const tenantId = normalizeTenantId(input.tenantId);

  if (!truthy(env.AGENTPROOF_USAGE_QUOTA_ENFORCEMENT_ENABLED)) {
    return {
      enforced: false,
      configured: false,
      store: "none",
      tenantId,
      feature: input.feature,
      period,
      reason: "quota-disabled"
    };
  }

  if (!tenantId) {
    return {
      enforced: true,
      configured: false,
      store: "none",
      feature: input.feature,
      period,
      reason: "quota-tenant-missing"
    };
  }

  const limits = readUsageQuotaLimits(env);
  if (!limits) {
    return {
      enforced: true,
      configured: false,
      store: "none",
      tenantId,
      feature: input.feature,
      period,
      reason: "quota-limits-invalid"
    };
  }

  const limit = limits.find((item) => item.tenantId === tenantId && item.enabled);
  if (!limit) {
    return {
      enforced: true,
      configured: false,
      store: "none",
      tenantId,
      feature: input.feature,
      period,
      reason: "quota-limit-missing"
    };
  }

  const config = getUsageQuotaStoreConfig(env);
  if (config) {
    const used = await readSupabaseUsageCount(config, limit.tenantId, period, input.feature);

    return usageQuotaStatusForCount(input.feature, limit, period, used, "supabase");
  }

  if (!truthy(env.AGENTPROOF_USAGE_QUOTA_ALLOW_MEMORY)) {
    throw new UsageQuotaStoreError("Usage quota durable store is not configured.");
  }

  const key = `${limit.tenantId}:${period}:${input.feature}`;
  const used = usageQuotaMemoryStore().get(key)?.size ?? 0;

  return usageQuotaStatusForCount(input.feature, limit, period, used, "memory");
}

export async function countTenantUsageRecords(
  input: { tenantId?: unknown },
  env = process.env
): Promise<TenantUsageRecordCount> {
  const tenantId = normalizeTenantId(input.tenantId);
  if (!tenantId) {
    throw new UsageQuotaStoreError("Tenant id is invalid.");
  }

  if (!truthy(env.AGENTPROOF_USAGE_QUOTA_ENFORCEMENT_ENABLED)) {
    return {
      count: 0,
      store: "none",
      durable: false,
      configured: false,
      disabled: true
    };
  }

  const config = getUsageQuotaStoreConfig(env);
  if (config) {
    return {
      count: await countSupabaseTenantUsageRecords(config, tenantId),
      store: "supabase",
      durable: true,
      configured: true
    };
  }

  if (!truthy(env.AGENTPROOF_USAGE_QUOTA_ALLOW_MEMORY)) {
    throw new UsageQuotaStoreError("Usage quota durable store is not configured.");
  }

  return {
    count: countMemoryTenantUsageRecords(tenantId),
    store: "memory",
    durable: false,
    configured: true
  };
}

export function clearUsageQuotaForTests() {
  usageQuotaMemoryStore().clear();
}

function reserveMemoryUsageQuota(
  input: UsageQuotaReservationInput,
  limit: UsageQuotaLimit,
  period: string
): UsageQuotaReservation {
  const idempotencyHash = hashQuotaKey(input.idempotencyKey);
  const key = `${limit.tenantId}:${period}:${input.feature}`;
  const records = usageQuotaMemoryStore().get(key) ?? new Set<string>();
  usageQuotaMemoryStore().set(key, records);

  if (records.has(idempotencyHash)) {
    return allowed(input, {
      store: "memory",
      tenantId: limit.tenantId,
      period,
      limit: limit.monthlyAnalysisLimit,
      used: records.size,
      remaining: Math.max(0, limit.monthlyAnalysisLimit - records.size),
      duplicate: true
    });
  }

  if (records.size >= limit.monthlyAnalysisLimit) {
    return denied(input, {
      store: "memory",
      tenantId: limit.tenantId,
      period,
      limit: limit.monthlyAnalysisLimit,
      used: records.size,
      remaining: 0,
      reason: "quota-exceeded"
    });
  }

  records.add(idempotencyHash);

  return allowed(input, {
    store: "memory",
    tenantId: limit.tenantId,
    period,
    limit: limit.monthlyAnalysisLimit,
    used: records.size,
    remaining: Math.max(0, limit.monthlyAnalysisLimit - records.size)
  });
}

async function reserveSupabaseUsageQuota(
  config: UsageQuotaStoreConfig,
  input: UsageQuotaReservationInput,
  limit: UsageQuotaLimit,
  period: string
): Promise<UsageQuotaReservation> {
  const idempotencyHash = hashQuotaKey(input.idempotencyKey);
  const id = usageRecordId(limit.tenantId, period, input.feature, idempotencyHash);
  const createdAt = (input.now ?? new Date()).toISOString();
  const response = await supabaseUsageRpcFetch(config, {
    p_id: id,
    p_tenant_id: limit.tenantId,
    p_period: period,
    p_feature: input.feature,
    p_idempotency_key_hash: idempotencyHash,
    p_limit: limit.monthlyAnalysisLimit,
    p_created_at: createdAt,
    p_records_table: config.recordsTable
  });

  if (!response.ok) {
    throw new UsageQuotaStoreError(`Usage quota reservation failed with status ${response.status}.`);
  }

  const result = await parseSupabaseUsageQuotaRpcResult(response);
  const used = normalizeUsageCount(result.used);
  if (used === null) {
    throw new UsageQuotaStoreError("Usage quota reservation returned invalid usage count.");
  }

  if (result.allowed === true) {
    return allowed(input, {
      store: "supabase",
      tenantId: limit.tenantId,
      period,
      limit: limit.monthlyAnalysisLimit,
      used,
      remaining: Math.max(0, limit.monthlyAnalysisLimit - used),
      duplicate: result.duplicate === true
    });
  }

  if (result.reason === "quota-exceeded") {
    return denied(input, {
      store: "supabase",
      tenantId: limit.tenantId,
      period,
      limit: limit.monthlyAnalysisLimit,
      used,
      remaining: 0,
      reason: "quota-exceeded"
    });
  }

  throw new UsageQuotaStoreError("Usage quota reservation returned invalid result.");
}

async function supabaseUsageRpcFetch(config: UsageQuotaStoreConfig, body: Record<string, unknown>) {
  return fetch(`${config.url}/rest/v1/rpc/${encodeURIComponent(config.reservationRpc)}`, {
    method: "POST",
    cache: "no-store",
    headers: {
      apikey: config.serviceRoleKey,
      Authorization: `Bearer ${config.serviceRoleKey}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify(body)
  });
}

async function readSupabaseUsageCount(
  config: UsageQuotaStoreConfig,
  tenantId: string,
  period: string,
  feature: UsageQuotaFeature
): Promise<number> {
  const params = new URLSearchParams({
    tenant_id: `eq.${tenantId}`,
    period: `eq.${period}`,
    feature: `eq.${feature}`,
    select: "id"
  });
  const response = await fetch(`${config.url}/rest/v1/${encodeURIComponent(config.recordsTable)}?${params.toString()}`, {
    method: "HEAD",
    cache: "no-store",
    headers: {
      apikey: config.serviceRoleKey,
      Authorization: `Bearer ${config.serviceRoleKey}`,
      Prefer: "count=exact",
      Range: "0-0"
    }
  });

  if (!response.ok) {
    throw new UsageQuotaStoreError(`Usage quota status failed with status ${response.status}.`);
  }

  const used = usageCountFromContentRange(response.headers.get("content-range"));
  if (used === null) {
    throw new UsageQuotaStoreError("Usage quota status returned invalid usage count.");
  }

  return used;
}

async function countSupabaseTenantUsageRecords(
  config: UsageQuotaStoreConfig,
  tenantId: string
): Promise<number> {
  const params = new URLSearchParams({
    tenant_id: `eq.${tenantId}`,
    select: "id"
  });
  const response = await fetch(`${config.url}/rest/v1/${encodeURIComponent(config.recordsTable)}?${params.toString()}`, {
    method: "HEAD",
    cache: "no-store",
    headers: {
      apikey: config.serviceRoleKey,
      Authorization: `Bearer ${config.serviceRoleKey}`,
      Prefer: "count=exact",
      Range: "0-0"
    }
  });

  if (!response.ok) {
    throw new UsageQuotaStoreError(`Usage record count failed with status ${response.status}.`);
  }

  const count = usageCountFromContentRange(response.headers.get("content-range"));
  if (count === null) {
    throw new UsageQuotaStoreError("Usage record count returned invalid usage count.");
  }

  return count;
}

function usageQuotaStatusForCount(
  feature: UsageQuotaFeature,
  limit: UsageQuotaLimit,
  period: string,
  used: number,
  store: "memory" | "supabase"
): UsageQuotaStatus {
  return {
    enforced: true,
    configured: true,
    store,
    tenantId: limit.tenantId,
    feature,
    period,
    plan: limit.plan,
    limit: limit.monthlyAnalysisLimit,
    used,
    remaining: Math.max(0, limit.monthlyAnalysisLimit - used)
  };
}

function countMemoryTenantUsageRecords(tenantId: string): number {
  let count = 0;
  for (const [key, records] of usageQuotaMemoryStore().entries()) {
    if (key.startsWith(`${tenantId}:`)) {
      count += records.size;
    }
  }

  return count;
}

async function parseSupabaseUsageQuotaRpcResult(response: Response): Promise<SupabaseUsageQuotaRpcResult> {
  const value = (await response.json().catch(() => null)) as unknown;
  const result = Array.isArray(value) ? value[0] : value;

  if (!result || typeof result !== "object" || Array.isArray(result)) {
    throw new UsageQuotaStoreError("Usage quota reservation returned a malformed response.");
  }

  return result as SupabaseUsageQuotaRpcResult;
}

function normalizeUsageQuotaLimit(input: UsageQuotaLimitInput): UsageQuotaLimit | null {
  const tenantId = normalizeTenantId(input.tenantId);
  const monthlyAnalysisLimit = normalizeLimit(input.monthlyAnalysisLimit);
  const connectedRepositoryLimit = input.connectedRepositoryLimit === undefined
    ? undefined
    : normalizeLimit(input.connectedRepositoryLimit);
  const plan = normalizePlanLabel(input.plan);
  const savedSummaryLinksEnabled = optionalBoolean(input.savedSummaryLinksEnabled, true);
  const markerCommentsEnabled = optionalBoolean(input.markerCommentsEnabled, true);
  const slackSummariesEnabled = optionalBoolean(input.slackSummariesEnabled, true);
  const structuredLlmVerifierEnabled = optionalBoolean(input.structuredLlmVerifierEnabled, false);

  if (
    !tenantId ||
    monthlyAnalysisLimit === null ||
    connectedRepositoryLimit === null ||
    savedSummaryLinksEnabled === null ||
    markerCommentsEnabled === null ||
    slackSummariesEnabled === null ||
    structuredLlmVerifierEnabled === null
  ) return null;

  return {
    tenantId,
    monthlyAnalysisLimit,
    enabled: input.enabled !== false,
    plan: plan || undefined,
    connectedRepositoryLimit,
    savedSummaryLinksEnabled,
    markerCommentsEnabled,
    slackSummariesEnabled,
    structuredLlmVerifierEnabled
  };
}

function normalizeLimit(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isInteger(value) || value < 0 || value > 1_000_000) {
    return null;
  }

  return value;
}

function normalizePlanLabel(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const plan = redactSecrets(value).trim().slice(0, 80);
  if (!plan) return undefined;
  if (/\b(?:acct|cus|cs|evt|in|pi|pm|price|prod|si|sub)_[a-z0-9_-]{4,}/i.test(plan)) return undefined;

  return /^[a-zA-Z0-9][a-zA-Z0-9 ._-]{0,79}$/.test(plan) ? plan : undefined;
}

function optionalBoolean(value: unknown, fallback: boolean): boolean | null {
  if (value === undefined) return fallback;
  return typeof value === "boolean" ? value : null;
}

function hasRequestedSideEffect(sideEffects: TenantPlanSideEffects): boolean {
  return sideEffects.saveReport || sideEffects.comment || sideEffects.slackSummary === true;
}

function allowed(
  input: UsageQuotaReservationInput,
  partial: Omit<UsageQuotaReservation, "allowed" | "enforced" | "feature">
): UsageQuotaReservation {
  return {
    allowed: true,
    enforced: true,
    feature: input.feature,
    ...partial
  };
}

function denied(
  input: UsageQuotaReservationInput,
  partial: Omit<UsageQuotaReservation, "allowed" | "enforced" | "feature">
): UsageQuotaReservation {
  return {
    allowed: false,
    enforced: true,
    feature: input.feature,
    ...partial
  };
}

function getUsageQuotaStoreConfig(env = process.env): UsageQuotaStoreConfig | null {
  const url = env.AGENTPROOF_USAGE_SUPABASE_URL;
  const serviceRoleKey = env.AGENTPROOF_USAGE_SUPABASE_SERVICE_ROLE_KEY;

  if (!url && !serviceRoleKey) return null;

  if (!url || !serviceRoleKey) {
    throw new UsageQuotaStoreError("Usage quota Supabase env is incomplete.");
  }

  return {
    url: trimTrailingSlash(url),
    serviceRoleKey,
    recordsTable: env.AGENTPROOF_USAGE_RECORDS_TABLE || DEFAULT_USAGE_RECORDS_TABLE,
    reservationRpc: env.AGENTPROOF_USAGE_RESERVATION_RPC || DEFAULT_USAGE_RESERVATION_RPC
  };
}

function normalizeUsageCount(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isInteger(value) || value < 0 || value > 1_000_000) {
    return null;
  }

  return value;
}

function usageCountFromContentRange(value: string | null): number | null {
  if (!value) return null;

  const match = value.match(/\/(\d+)$/);
  if (!match) return null;

  return normalizeUsageCount(Number(match[1]));
}

function usageQuotaPeriod(now: Date): string {
  return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
}

function usageRecordId(
  tenantId: string,
  period: string,
  feature: UsageQuotaFeature,
  idempotencyHash: string
): string {
  return hashQuotaKey(`${tenantId}:${period}:${feature}:${idempotencyHash}`);
}

function hashQuotaKey(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

function normalizeTenantId(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;

  const normalized = redactSecrets(value).trim();

  return /^[a-zA-Z0-9][a-zA-Z0-9_-]{1,79}$/.test(normalized) ? normalized : undefined;
}

function usageQuotaMemoryStore() {
  const globalStore = globalThis as GlobalWithUsageQuota;
  globalStore.__agentproofUsageQuotaRecords ??= new Map<string, Set<string>>();

  return globalStore.__agentproofUsageQuotaRecords;
}

function truthy(value: string | undefined): boolean {
  return /^(1|true|yes|on)$/i.test(value?.trim() ?? "");
}

function trimTrailingSlash(value: string): string {
  return value.replace(/\/+$/, "");
}
