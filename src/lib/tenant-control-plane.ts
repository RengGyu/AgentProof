import { isReportLanguage, type ReportLanguage } from "./tenant-report-language";
import { redactSecrets } from "./redact";
import { getControlPlaneSupabaseEnv } from "./control-plane-supabase";
import {
  assertTenantDeletionNotActiveAsync,
  isTenantDeletionActive,
  isTenantDeletionActiveAsync
} from "./tenant-deletion-state";
import { HYBRID_PLANNER_CONSENT_VERSION } from "./hybrid-planner-consent";

export const TENANT_CONTROL_PLANE_GRANTS_ENV = "AGENTPROOF_TENANT_REPOSITORY_GRANTS";
export const DEFAULT_TENANT_REPOSITORY_GRANTS_TABLE = "agentproof_tenant_repository_grants";

export type LlmAnalysisMode = "essential" | "enhanced";
export type HybridPlannerConsentVersion = typeof HYBRID_PLANNER_CONSENT_VERSION;
export const PRIVATE_ANALYSIS_CONSENT_VERSION = "2026-09-24.v1" as const;
export type PrivateAnalysisConsentVersion = typeof PRIVATE_ANALYSIS_CONSENT_VERSION;

export interface TenantControlPlaneSettings {
  enabled: boolean;
}

export interface TenantRepositoryGrant {
  tenantId: string;
  installationId: number;
  repositoryId?: number;
  repositoryFullName: string;
  enabled: boolean;
  analysisEnabled: boolean;
  commentEnabled: boolean;
  saveReportsEnabled: boolean;
  slackNotificationsEnabled: boolean;
  llmAnalysisMode?: LlmAnalysisMode;
  reportLanguage?: ReportLanguage;
  hybridPlannerConsentVersion?: HybridPlannerConsentVersion;
  privateAnalysisConsentVersion?: PrivateAnalysisConsentVersion;
  repositoryPrivate?: boolean;
}

export interface TenantRepositoryGrantDecision {
  enabled: boolean;
  required: boolean;
  grant?: TenantRepositoryGrant;
  reason?: "control-plane-disabled" | "grant-missing" | "grant-disabled" | "analysis-disabled" | "private-consent-required" | "invalid-grants" | "tenant-deletion-active";
}

export interface TenantRepositoryGrantSettingsInput {
  tenantId?: unknown;
  installationId?: unknown;
  repositoryId?: unknown;
  enabled?: unknown;
  analysisEnabled?: unknown;
  commentEnabled?: unknown;
  saveReportsEnabled?: unknown;
  slackNotificationsEnabled?: unknown;
  llmAnalysisMode?: unknown;
  reportLanguage?: unknown;
  hybridPlannerConsentVersion?: unknown;
  privateAnalysisConsentVersion?: unknown;
  repositoryPrivate?: unknown;
}

export interface TenantRepositoryGrantDisableResult {
  updatedCount: number;
  grants: TenantRepositoryGrant[];
}

export interface TenantRepositoryGrantTenantDeletionDisableResult {
  privacy: "tenant-repository-grant-disable-metadata-only";
  matchedCount: number;
  disabledCount: number;
  store: "env" | "memory" | "supabase";
  durable: boolean;
  configured: boolean;
  manualReviewRequired?: boolean;
}

export interface TenantRepositoryGrantCount {
  count: number;
  store: "env" | "memory" | "supabase";
  durable: boolean;
  configured: boolean;
}

interface TenantRepositoryGrantInput {
  tenantId?: unknown;
  installationId?: unknown;
  repositoryId?: unknown;
  repositoryFullName?: unknown;
  enabled?: unknown;
  analysisEnabled?: unknown;
  commentEnabled?: unknown;
  saveReportsEnabled?: unknown;
  slackNotificationsEnabled?: unknown;
  llmAnalysisMode?: unknown;
  reportLanguage?: unknown;
  hybridPlannerConsentVersion?: unknown;
  privateAnalysisConsentVersion?: unknown;
  repositoryPrivate?: unknown;
}

interface TenantRepositoryGrantRow {
  tenant_id: string;
  installation_id: number;
  repository_id?: number | null;
  repository_full_name: string;
  enabled: boolean;
  analysis_enabled: boolean;
  comment_enabled: boolean;
  save_reports_enabled: boolean;
  slack_notifications_enabled: boolean;
  llm_analysis_mode?: LlmAnalysisMode | null;
  report_language?: ReportLanguage;
  hybrid_planner_consent_version?: HybridPlannerConsentVersion | null;
  private_analysis_consent_version?: PrivateAnalysisConsentVersion | null;
  repository_is_private?: boolean | null;
  created_at?: string;
  updated_at?: string;
}

interface TenantGrantStoreConfig {
  url: string;
  serviceRoleKey: string;
  table: string;
}

type GlobalWithTenantGrants = typeof globalThis & {
  __agentproofTenantRepositoryGrants?: Map<string, TenantRepositoryGrant>;
};

const TENANT_REPOSITORY_GRANT_SELECT =
  "select=tenant_id,installation_id,repository_id,repository_full_name,repository_is_private,enabled,analysis_enabled,comment_enabled,save_reports_enabled,slack_notifications_enabled,llm_analysis_mode,report_language,hybrid_planner_consent_version,private_analysis_consent_version";

export class TenantControlPlaneStoreError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "TenantControlPlaneStoreError";
  }
}

export function getTenantControlPlaneSettings(env = process.env): TenantControlPlaneSettings {
  return {
    enabled: truthy(env.AGENTPROOF_TENANT_CONTROL_PLANE_ENABLED)
  };
}

export function authorizeTenantRepositoryGrant(
  input: { installationId: number; repositoryFullName: string; repositoryId?: number },
  env = process.env
): TenantRepositoryGrantDecision {
  const settings = getTenantControlPlaneSettings(env);

  if (!settings.enabled) {
    return {
      enabled: false,
      required: false,
      reason: "control-plane-disabled"
    };
  }

  const grants = readTenantRepositoryGrants(env);
  if (!grants) {
    return {
      enabled: true,
      required: true,
      reason: "invalid-grants"
    };
  }

  const grant = grants.find((item) =>
    item.installationId === input.installationId &&
    sameRepositoryGrant(item, input)
  );

  if (!grant) {
    return {
      enabled: true,
      required: true,
      reason: "grant-missing"
    };
  }

  return decisionForGrant(grant, env);
}

export async function authorizeTenantRepositoryGrantAsync(
  input: { installationId: number; repositoryFullName: string; repositoryId?: number },
  env = process.env
): Promise<TenantRepositoryGrantDecision> {
  const envDecision = authorizeTenantRepositoryGrant(input, env);

  if (!envDecision.enabled || envDecision.grant || envDecision.reason === "invalid-grants") {
    if (envDecision.grant && await isTenantDeletionActiveAsync({ tenantId: envDecision.grant.tenantId }, env)) {
      return {
        enabled: true,
        required: true,
        grant: envDecision.grant,
        reason: "tenant-deletion-active"
      };
    }

    return envDecision;
  }

  const storedGrant = await findStoredTenantRepositoryGrant(input, env);
  if (!storedGrant) {
    return envDecision;
  }

  if (await isTenantDeletionActiveAsync({ tenantId: storedGrant.tenantId }, env)) {
    return {
      enabled: true,
      required: true,
      grant: storedGrant,
      reason: "tenant-deletion-active"
    };
  }

  return decisionForGrant(storedGrant, env);
}

export function readTenantRepositoryGrants(env = process.env): TenantRepositoryGrant[] | null {
  const raw = env[TENANT_CONTROL_PLANE_GRANTS_ENV];

  if (!raw?.trim()) {
    return [];
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }

  if (!Array.isArray(parsed)) {
    return null;
  }

  const grants: TenantRepositoryGrant[] = [];

  for (const item of parsed) {
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      return null;
    }

    const grant = normalizeGrant(item as TenantRepositoryGrantInput);
    if (!grant) {
      return null;
    }

    grants.push(grant);
  }

  return grants.slice(0, 500);
}

export async function createTenantRepositoryGrant(
  input: TenantRepositoryGrantInput,
  env = process.env
): Promise<TenantRepositoryGrant> {
  const grant = normalizeGrant(input);

  if (!grant) {
    throw new TenantControlPlaneStoreError("Tenant repository grant is invalid.");
  }

  const config = getTenantGrantStoreConfig(env);
  if (config) {
    if (!grant.repositoryId) {
      throw new TenantControlPlaneStoreError("Durable tenant repository grants require a GitHub repository id.");
    }
    await assertTenantDeletionNotActiveAsync({ tenantId: grant.tenantId }, env);
    await createSupabaseTenantRepositoryGrant(config, grant);
  } else if (truthy(env.AGENTPROOF_TENANT_GRANTS_ALLOW_MEMORY)) {
    await assertTenantDeletionNotActiveAsync({ tenantId: grant.tenantId }, env);
    tenantGrantMemoryStore().set(tenantGrantKey(grant.installationId, grant.repositoryFullName, grant.repositoryId), grant);
  } else {
    throw new TenantControlPlaneStoreError("Tenant repository grant store is not configured.");
  }

  return grant;
}

export function clearTenantRepositoryGrantsForTests() {
  tenantGrantMemoryStore().clear();
}

export async function listTenantRepositoryGrants(
  input: { tenantId?: unknown },
  env = process.env
): Promise<TenantRepositoryGrant[]> {
  const tenantId = normalizeId(input.tenantId);
  if (!tenantId) {
    throw new TenantControlPlaneStoreError("Tenant id is invalid.");
  }

  const config = getTenantGrantStoreConfig(env);
  if (config) {
    return listSupabaseTenantRepositoryGrants(config, tenantId);
  }

  if (!truthy(env.AGENTPROOF_TENANT_GRANTS_ALLOW_MEMORY)) {
    throw new TenantControlPlaneStoreError("Tenant repository grant store is not configured.");
  }

  return Array.from(tenantGrantMemoryStore().values())
    .filter((grant) => grant.tenantId === tenantId)
    .sort(compareTenantRepositoryGrants)
    .slice(0, 500);
}

export async function countTenantRepositoryGrants(
  input: { tenantId?: unknown },
  env = process.env
): Promise<TenantRepositoryGrantCount> {
  const tenantId = normalizeId(input.tenantId);
  if (!tenantId) {
    throw new TenantControlPlaneStoreError("Tenant id is invalid.");
  }

  const config = getTenantGrantStoreConfig(env);
  if (config) {
    return {
      count: await countSupabaseTenantRepositoryGrants(config, tenantId),
      store: "supabase",
      durable: true,
      configured: true
    };
  }

  if (truthy(env.AGENTPROOF_TENANT_GRANTS_ALLOW_MEMORY)) {
    return {
      count: Array.from(tenantGrantMemoryStore().values()).filter((grant) => grant.tenantId === tenantId).length,
      store: "memory",
      durable: false,
      configured: true
    };
  }

  const envGrants = readTenantRepositoryGrants(env);
  if (envGrants) {
    return {
      count: envGrants.filter((grant) => grant.tenantId === tenantId).length,
      store: "env",
      durable: false,
      configured: true
    };
  }

  throw new TenantControlPlaneStoreError("Tenant repository grant store is not configured.");
}

export async function countActiveTenantRepositoryGrants(
  env = process.env
): Promise<TenantRepositoryGrantCount> {
  const config = getTenantGrantStoreConfig(env);
  if (config) {
    return {
      count: await countSupabaseActiveTenantRepositoryGrants(config),
      store: "supabase",
      durable: true,
      configured: true
    };
  }

  if (truthy(env.AGENTPROOF_TENANT_GRANTS_ALLOW_MEMORY)) {
    return {
      count: Array.from(tenantGrantMemoryStore().values()).filter(isActiveAnalysisGrant).length,
      store: "memory",
      durable: false,
      configured: true
    };
  }

  const envGrants = readTenantRepositoryGrants(env);
  if (envGrants) {
    return {
      count: envGrants.filter(isActiveAnalysisGrant).length,
      store: "env",
      durable: false,
      configured: true
    };
  }

  throw new TenantControlPlaneStoreError("Tenant repository grant store is not configured.");
}

export async function updateTenantRepositoryGrantSettings(
  input: TenantRepositoryGrantSettingsInput,
  env = process.env
): Promise<TenantRepositoryGrant> {
  const normalized = normalizeGrantSettingsUpdate(input);
  if (!normalized) {
    throw new TenantControlPlaneStoreError("Tenant repository grant settings are invalid.");
  }
  await assertTenantDeletionNotActiveAsync({ tenantId: normalized.tenantId }, env);

  const config = getTenantGrantStoreConfig(env);
  if (config) {
    return updateSupabaseTenantRepositoryGrantSettings(config, normalized);
  }

  if (!truthy(env.AGENTPROOF_TENANT_GRANTS_ALLOW_MEMORY)) {
    throw new TenantControlPlaneStoreError("Tenant repository grant store is not configured.");
  }

  const existing = findMemoryTenantRepositoryGrant(normalized);
  if (!existing) {
    throw new TenantControlPlaneStoreError("Tenant repository grant was not found.");
  }

  const updated = applyTenantRepositoryGrantSettings(existing, normalized.settings);
  if (!updated) {
    throw new TenantControlPlaneStoreError("Tenant repository grant consent is invalid for this repository mode.");
  }
  tenantGrantMemoryStore().set(tenantGrantKey(updated.installationId, updated.repositoryFullName, updated.repositoryId), updated);

  return updated;
}

export async function disableTenantRepositoryGrantsForInstallation(
  input: { installationId?: unknown },
  env = process.env
): Promise<TenantRepositoryGrantDisableResult> {
  const installationId = normalizeInstallationId(input.installationId);
  if (!installationId) {
    throw new TenantControlPlaneStoreError("GitHub App installation id is invalid.");
  }

  const config = getTenantGrantStoreConfig(env);
  if (config) {
    return disableSupabaseTenantRepositoryGrants(config, { installationId });
  }

  if (!truthy(env.AGENTPROOF_TENANT_GRANTS_ALLOW_MEMORY)) {
    throw new TenantControlPlaneStoreError("Tenant repository grant store is not configured.");
  }

  return disableMemoryTenantRepositoryGrants({ installationId });
}

export async function disableTenantRepositoryGrantsForRepositories(
  input: { installationId?: unknown; repositoryIds?: unknown },
  env = process.env
): Promise<TenantRepositoryGrantDisableResult> {
  const installationId = normalizeInstallationId(input.installationId);
  const repositoryIds = normalizeRepositoryIdList(input.repositoryIds);
  if (!installationId || repositoryIds.length === 0) {
    throw new TenantControlPlaneStoreError("GitHub App repository grant disable input is invalid.");
  }

  const config = getTenantGrantStoreConfig(env);
  if (config) {
    return disableSupabaseTenantRepositoryGrants(config, { installationId, repositoryIds });
  }

  if (!truthy(env.AGENTPROOF_TENANT_GRANTS_ALLOW_MEMORY)) {
    throw new TenantControlPlaneStoreError("Tenant repository grant store is not configured.");
  }

  return disableMemoryTenantRepositoryGrants({ installationId, repositoryIds });
}

export async function disableTenantRepositoryGrantsForTenantDeletion(
  input: { tenantId?: unknown },
  env = process.env
): Promise<TenantRepositoryGrantTenantDeletionDisableResult> {
  const tenantId = normalizeId(input.tenantId);
  if (!tenantId) {
    throw new TenantControlPlaneStoreError("Tenant id is invalid.");
  }

  const config = getTenantGrantStoreConfig(env);
  if (config) {
    const matchedCount = await countSupabaseTenantRepositoryGrants(config, tenantId);
    await disableSupabaseTenantRepositoryGrantsForTenant(config, tenantId);

    return {
      privacy: "tenant-repository-grant-disable-metadata-only",
      matchedCount,
      disabledCount: matchedCount,
      store: "supabase",
      durable: true,
      configured: true
    };
  }

  if (truthy(env.AGENTPROOF_TENANT_GRANTS_ALLOW_MEMORY)) {
    const disabledCount = disableMemoryTenantRepositoryGrantsForTenant(tenantId);

    return {
      privacy: "tenant-repository-grant-disable-metadata-only",
      matchedCount: disabledCount,
      disabledCount,
      store: "memory",
      durable: false,
      configured: true
    };
  }

  const envGrants = readTenantRepositoryGrants(env);
  if (envGrants) {
    return {
      privacy: "tenant-repository-grant-disable-metadata-only",
      matchedCount: envGrants.filter((grant) => grant.tenantId === tenantId).length,
      disabledCount: 0,
      store: "env",
      durable: false,
      configured: true,
      manualReviewRequired: true
    };
  }

  throw new TenantControlPlaneStoreError("Tenant repository grant store is not configured.");
}

export function tenantGrantPublicReason(reason: TenantRepositoryGrantDecision["reason"]): string {
  if (reason === "grant-disabled") {
    return "Repository grant is disabled for this GitHub App installation.";
  }

  if (reason === "analysis-disabled") {
    return "Repository grant exists, but DiffEvidence analysis is disabled for this repository.";
  }

  if (reason === "private-consent-required") {
    return "Private repository analysis is off until its code-analysis notice is accepted.";
  }

  if (reason === "tenant-deletion-active") {
    return "Repository grant is not active.";
  }

  if (reason === "invalid-grants") {
    return "Tenant repository grants are misconfigured.";
  }

  return "No active tenant repository grant matches this GitHub App installation and repository.";
}

export function resolveTenantRepositoryLlmAnalysisMode(grant: Pick<TenantRepositoryGrant, "llmAnalysisMode"> | undefined): LlmAnalysisMode {
  return grant?.llmAnalysisMode === "enhanced" ? "enhanced" : "essential";
}

function normalizeGrant(input: TenantRepositoryGrantInput): TenantRepositoryGrant | null {
  const tenantId = normalizeId(input.tenantId);
  const installationId = normalizeInstallationId(input.installationId);
  const repositoryId = normalizeOptionalRepositoryId(input.repositoryId);
  const repositoryFullName = normalizeRepositoryFullName(input.repositoryFullName);
  const llmAnalysisMode = normalizeOptionalLlmAnalysisMode(input.llmAnalysisMode);
  const hybridPlannerConsentVersion = normalizeOptionalHybridPlannerConsentVersion(input.hybridPlannerConsentVersion);
  const privateAnalysisConsentVersion = normalizeOptionalPrivateAnalysisConsentVersion(input.privateAnalysisConsentVersion);
  const repositoryPrivate = normalizeOptionalRepositoryPrivate(input.repositoryPrivate);

  if (!tenantId || !installationId || !repositoryFullName || (input.reportLanguage !== undefined && !isReportLanguage(input.reportLanguage)) || llmAnalysisMode === null || hybridPlannerConsentVersion === null || privateAnalysisConsentVersion === null || repositoryPrivate === null) {
    return null;
  }
  if (hybridPlannerConsentVersion && (llmAnalysisMode !== "enhanced" || repositoryPrivate !== true)) return null;
  if (privateAnalysisConsentVersion && repositoryPrivate !== true) return null;

  return {
    tenantId,
    installationId,
    ...(repositoryId ? { repositoryId } : {}),
    repositoryFullName,
    enabled: input.enabled !== false,
    analysisEnabled: input.analysisEnabled !== false,
    commentEnabled: input.commentEnabled === true,
    saveReportsEnabled: input.saveReportsEnabled === true,
    slackNotificationsEnabled: input.slackNotificationsEnabled === true,
    ...(llmAnalysisMode ? { llmAnalysisMode } : {}),
    ...(isReportLanguage(input.reportLanguage) ? { reportLanguage: input.reportLanguage } : {}),
    ...(hybridPlannerConsentVersion ? { hybridPlannerConsentVersion } : {}),
    ...(privateAnalysisConsentVersion ? { privateAnalysisConsentVersion } : {}),
    ...(repositoryPrivate !== undefined ? { repositoryPrivate } : {})
  };
}

async function findStoredTenantRepositoryGrant(
  input: { installationId: number; repositoryFullName: string; repositoryId?: number },
  env = process.env
): Promise<TenantRepositoryGrant | undefined> {
  const config = getTenantGrantStoreConfig(env);

  if (config) {
    return findSupabaseTenantRepositoryGrant(config, input);
  }

  if (!truthy(env.AGENTPROOF_TENANT_GRANTS_ALLOW_MEMORY)) {
    return undefined;
  }

  return tenantGrantMemoryStore().get(tenantGrantKey(input.installationId, input.repositoryFullName, input.repositoryId));
}

async function createSupabaseTenantRepositoryGrant(config: TenantGrantStoreConfig, grant: TenantRepositoryGrant) {
  if (!grant.repositoryId) {
    throw new TenantControlPlaneStoreError("Durable tenant repository grants require a GitHub repository id.");
  }

  const now = new Date().toISOString();
  const response = await supabaseTenantGrantFetch(config, "?on_conflict=tenant_id,installation_id,repository_id", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Prefer: "resolution=merge-duplicates,return=minimal"
    },
    body: JSON.stringify(toTenantRepositoryGrantRow(grant, now))
  });

  if (!response.ok) {
    throw new TenantControlPlaneStoreError(`Tenant repository grant store failed with HTTP ${response.status}.`);
  }
}

async function listSupabaseTenantRepositoryGrants(
  config: TenantGrantStoreConfig,
  tenantId: string
): Promise<TenantRepositoryGrant[]> {
  const response = await supabaseTenantGrantFetch(
    config,
    [
      `?tenant_id=eq.${encodeURIComponent(tenantId)}`,
      TENANT_REPOSITORY_GRANT_SELECT,
      "order=repository_full_name.asc",
      "limit=500"
    ].join("&"),
    { method: "GET" }
  );

  if (!response.ok) {
    throw new TenantControlPlaneStoreError(`Tenant repository grant list failed with HTTP ${response.status}.`);
  }

  const rows = (await response.json().catch(() => [])) as unknown;
  if (!Array.isArray(rows)) return [];

  return rows
    .map((row) => rowToTenantRepositoryGrant(row))
    .filter((grant): grant is TenantRepositoryGrant => Boolean(grant))
    .slice(0, 500);
}

async function countSupabaseTenantRepositoryGrants(
  config: TenantGrantStoreConfig,
  tenantId: string
): Promise<number> {
  const response = await supabaseTenantGrantFetch(
    config,
    [
      `?tenant_id=eq.${encodeURIComponent(tenantId)}`,
      "select=tenant_id"
    ].join("&"),
    {
      method: "HEAD",
      headers: {
        Prefer: "count=exact",
        Range: "0-0"
      }
    }
  );

  if (!response.ok) {
    throw new TenantControlPlaneStoreError(`Tenant repository grant count failed with HTTP ${response.status}.`);
  }

  const count = countFromContentRange(response.headers.get("content-range"));
  if (count === null) {
    throw new TenantControlPlaneStoreError("Tenant repository grant count returned an invalid range.");
  }

  return count;
}

async function countSupabaseActiveTenantRepositoryGrants(
  config: TenantGrantStoreConfig
): Promise<number> {
  const response = await supabaseTenantGrantFetch(
    config,
    [
      "?enabled=eq.true",
      "analysis_enabled=eq.true",
      "select=tenant_id"
    ].join("&"),
    {
      method: "HEAD",
      headers: {
        Prefer: "count=exact",
        Range: "0-0"
      }
    }
  );

  if (!response.ok) {
    throw new TenantControlPlaneStoreError(`Tenant repository grant count failed with HTTP ${response.status}.`);
  }

  const count = countFromContentRange(response.headers.get("content-range"));
  if (count === null) {
    throw new TenantControlPlaneStoreError("Tenant repository grant count returned an invalid range.");
  }

  return count;
}

function isActiveAnalysisGrant(grant: TenantRepositoryGrant): boolean {
  return grant.enabled && grant.analysisEnabled;
}

async function findSupabaseTenantRepositoryGrant(
  config: TenantGrantStoreConfig,
  input: { installationId: number; repositoryFullName: string; repositoryId?: number }
): Promise<TenantRepositoryGrant | undefined> {
  const response = await supabaseTenantGrantFetch(
    config,
    [
      `?installation_id=eq.${encodeURIComponent(String(input.installationId))}`,
      input.repositoryId
        ? `repository_id=eq.${encodeURIComponent(String(input.repositoryId))}`
        : `repository_full_name=eq.${encodeURIComponent(input.repositoryFullName)}`,
      TENANT_REPOSITORY_GRANT_SELECT,
      "limit=1"
    ].join("&"),
    { method: "GET" }
  );

  if (!response.ok) {
    throw new TenantControlPlaneStoreError(`Tenant repository grant lookup failed with HTTP ${response.status}.`);
  }

  const rows = (await response.json().catch(() => [])) as unknown;
  if (!Array.isArray(rows)) return undefined;

  return rowToTenantRepositoryGrant(rows[0]);
}

async function updateSupabaseTenantRepositoryGrantSettings(
  config: TenantGrantStoreConfig,
  input: {
    tenantId: string;
    installationId: number;
    repositoryId: number;
    settings: TenantRepositoryGrantSettings;
  }
): Promise<TenantRepositoryGrant> {
  if (config.table !== DEFAULT_TENANT_REPOSITORY_GRANTS_TABLE) {
    throw new TenantControlPlaneStoreError("Atomic tenant repository grant settings require the canonical grant table.");
  }
  const response = await supabaseTenantGrantRpc(config, "agentproof_update_tenant_repository_grant_settings", {
    p_tenant_id: input.tenantId,
    p_installation_id: input.installationId,
    p_repository_id: input.repositoryId,
    p_enabled: input.settings.enabled ?? null,
    p_analysis_enabled: input.settings.analysisEnabled ?? null,
    p_comment_enabled: input.settings.commentEnabled ?? null,
    p_save_reports_enabled: input.settings.saveReportsEnabled ?? null,
    p_slack_notifications_enabled: input.settings.slackNotificationsEnabled ?? null,
    p_llm_analysis_mode: input.settings.llmAnalysisMode ?? null,
    p_report_language: input.settings.reportLanguage ?? null,
    p_hybrid_planner_consent_requested: input.settings.hybridPlannerConsentVersion === HYBRID_PLANNER_CONSENT_VERSION
      ? true
      : input.settings.hybridPlannerConsentVersion === null
        ? false
        : null,
    p_private_analysis_consent_requested: input.settings.privateAnalysisConsentVersion === PRIVATE_ANALYSIS_CONSENT_VERSION
      ? true
      : input.settings.privateAnalysisConsentVersion === null
        ? false
        : null
  });

  if (!response.ok) {
    throw new TenantControlPlaneStoreError(`Tenant repository grant update failed with HTTP ${response.status}.`);
  }

  const rows = (await response.json().catch(() => [])) as unknown;
  const updated = Array.isArray(rows) ? rowToTenantRepositoryGrant(rows[0]) : undefined;
  if (!updated) {
    throw new TenantControlPlaneStoreError("Tenant repository grant was not found.");
  }

  return updated;
}

async function disableSupabaseTenantRepositoryGrants(
  config: TenantGrantStoreConfig,
  input: { installationId: number; repositoryIds?: number[] }
): Promise<TenantRepositoryGrantDisableResult> {
  const filters = [
    `?installation_id=eq.${encodeURIComponent(String(input.installationId))}`,
    ...(input.repositoryIds?.length
      ? [`repository_id=in.(${input.repositoryIds.map((id) => encodeURIComponent(String(id))).join(",")})`]
      : []),
    TENANT_REPOSITORY_GRANT_SELECT
  ];
  const response = await supabaseTenantGrantFetch(config, filters.join("&"), {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Prefer: "return=representation"
    },
    body: JSON.stringify({
      enabled: false,
      analysis_enabled: false,
      comment_enabled: false,
      save_reports_enabled: false,
      slack_notifications_enabled: false,
      updated_at: new Date().toISOString()
    })
  });

  if (!response.ok) {
    throw new TenantControlPlaneStoreError(`Tenant repository grant disable failed with HTTP ${response.status}.`);
  }

  const rows = (await response.json().catch(() => [])) as unknown;
  const grants = Array.isArray(rows)
    ? rows
      .map((row) => rowToTenantRepositoryGrant(row))
      .filter((grant): grant is TenantRepositoryGrant => Boolean(grant))
    : [];

  return {
    updatedCount: grants.length,
    grants
  };
}

async function disableSupabaseTenantRepositoryGrantsForTenant(
  config: TenantGrantStoreConfig,
  tenantId: string
): Promise<void> {
  const response = await supabaseTenantGrantFetch(
    config,
    `?tenant_id=eq.${encodeURIComponent(tenantId)}`,
    {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Prefer: "return=minimal"
      },
      body: JSON.stringify({
        enabled: false,
        analysis_enabled: false,
        comment_enabled: false,
        save_reports_enabled: false,
        slack_notifications_enabled: false,
        updated_at: new Date().toISOString()
      })
    }
  );

  if (!response.ok) {
    throw new TenantControlPlaneStoreError(`Tenant repository grant tenant disable failed with HTTP ${response.status}.`);
  }
}

async function supabaseTenantGrantFetch(config: TenantGrantStoreConfig, query: string, init: RequestInit) {
  return fetch(`${config.url}/rest/v1/${encodeURIComponent(config.table)}${query}`, {
    ...init,
    cache: "no-store",
    headers: {
      apikey: config.serviceRoleKey,
      Authorization: `Bearer ${config.serviceRoleKey}`,
      ...(init.headers ?? {})
    }
  });
}

async function supabaseTenantGrantRpc(config: TenantGrantStoreConfig, functionName: string, body: Record<string, unknown>) {
  return fetch(`${config.url}/rest/v1/rpc/${encodeURIComponent(functionName)}`, {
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

function getTenantGrantStoreConfig(env = process.env): TenantGrantStoreConfig | null {
  const shared = getControlPlaneSupabaseEnv(env);
  const url = env.AGENTPROOF_TENANT_GRANTS_SUPABASE_URL || shared.url;
  const serviceRoleKey =
    env.AGENTPROOF_TENANT_GRANTS_SUPABASE_SERVICE_ROLE_KEY ||
    shared.serviceRoleKey ||
    "";

  if (!url && !serviceRoleKey) return null;

  if (!url || !serviceRoleKey) {
    throw new TenantControlPlaneStoreError("Tenant repository grant Supabase env is incomplete.");
  }

  return {
    url: trimTrailingSlash(url),
    serviceRoleKey,
    table: env.AGENTPROOF_TENANT_REPOSITORY_GRANTS_TABLE || DEFAULT_TENANT_REPOSITORY_GRANTS_TABLE
  };
}

function toTenantRepositoryGrantRow(grant: TenantRepositoryGrant, now: string): TenantRepositoryGrantRow {
  return {
    tenant_id: grant.tenantId,
    installation_id: grant.installationId,
    repository_id: grant.repositoryId ?? null,
    repository_full_name: grant.repositoryFullName,
    repository_is_private: grant.repositoryPrivate ?? null,
    enabled: grant.enabled,
    analysis_enabled: grant.analysisEnabled,
    comment_enabled: grant.commentEnabled,
    save_reports_enabled: grant.saveReportsEnabled,
    slack_notifications_enabled: grant.slackNotificationsEnabled,
    ...(grant.reportLanguage ? { report_language: grant.reportLanguage } : {}),
    ...(grant.llmAnalysisMode ? { llm_analysis_mode: grant.llmAnalysisMode } : {}),
    ...(grant.hybridPlannerConsentVersion ? { hybrid_planner_consent_version: grant.hybridPlannerConsentVersion } : {}),
    ...(grant.privateAnalysisConsentVersion ? { private_analysis_consent_version: grant.privateAnalysisConsentVersion } : {}),
    created_at: now,
    updated_at: now
  };
}

type TenantRepositoryGrantSettings = Partial<Pick<TenantRepositoryGrant, "enabled" | "analysisEnabled" | "commentEnabled" | "saveReportsEnabled" | "slackNotificationsEnabled" | "llmAnalysisMode" | "reportLanguage">> & {
  hybridPlannerConsentVersion?: HybridPlannerConsentVersion | null;
  privateAnalysisConsentVersion?: PrivateAnalysisConsentVersion | null;
};

function toTenantRepositoryGrantSettingsRow(settings: TenantRepositoryGrantSettings) {
  const row: Partial<TenantRepositoryGrantRow> = {};

  if (settings.enabled !== undefined) row.enabled = settings.enabled;
  if (settings.analysisEnabled !== undefined) row.analysis_enabled = settings.analysisEnabled;
  if (settings.commentEnabled !== undefined) row.comment_enabled = settings.commentEnabled;
  if (settings.saveReportsEnabled !== undefined) row.save_reports_enabled = settings.saveReportsEnabled;
  if (settings.slackNotificationsEnabled !== undefined) row.slack_notifications_enabled = settings.slackNotificationsEnabled;
  if (settings.reportLanguage !== undefined) row.report_language = settings.reportLanguage;
  if (settings.llmAnalysisMode !== undefined) row.llm_analysis_mode = settings.llmAnalysisMode;
  if (settings.hybridPlannerConsentVersion !== undefined) row.hybrid_planner_consent_version = settings.hybridPlannerConsentVersion;
  if (settings.privateAnalysisConsentVersion !== undefined) row.private_analysis_consent_version = settings.privateAnalysisConsentVersion;

  return row;
}

function rowToTenantRepositoryGrant(row: unknown): TenantRepositoryGrant | undefined {
  if (!row || typeof row !== "object" || Array.isArray(row)) return undefined;
  const value = row as Partial<TenantRepositoryGrantRow>;

  return normalizeGrant({
    tenantId: value.tenant_id,
    installationId: value.installation_id,
    repositoryId: value.repository_id,
    repositoryFullName: value.repository_full_name,
    repositoryPrivate: value.repository_is_private,
    enabled: value.enabled,
    analysisEnabled: value.analysis_enabled,
    commentEnabled: value.comment_enabled,
    saveReportsEnabled: value.save_reports_enabled,
    slackNotificationsEnabled: value.slack_notifications_enabled,
    reportLanguage: value.report_language,
    llmAnalysisMode: value.llm_analysis_mode
    ,hybridPlannerConsentVersion: value.hybrid_planner_consent_version,
    privateAnalysisConsentVersion: value.private_analysis_consent_version
  }) ?? undefined;
}

function normalizeGrantSettingsUpdate(input: TenantRepositoryGrantSettingsInput): {
  tenantId: string;
  installationId: number;
  repositoryId: number;
  settings: TenantRepositoryGrantSettings;
} | null {
  const tenantId = normalizeId(input.tenantId);
  const installationId = normalizeInstallationId(input.installationId);
  const repositoryId = normalizeOptionalRepositoryId(input.repositoryId);
  const llmAnalysisMode = normalizeOptionalLlmAnalysisMode(input.llmAnalysisMode);
  const hybridPlannerConsentVersion = normalizeOptionalHybridPlannerConsentVersion(input.hybridPlannerConsentVersion);
  const privateAnalysisConsentVersion = normalizeOptionalPrivateAnalysisConsentVersion(input.privateAnalysisConsentVersion);
  if (input.reportLanguage !== undefined && !isReportLanguage(input.reportLanguage)) return null;
  if (input.llmAnalysisMode !== undefined && llmAnalysisMode === null) return null;
  if (input.hybridPlannerConsentVersion !== undefined && input.hybridPlannerConsentVersion !== null && hybridPlannerConsentVersion === null) return null;
  if (input.privateAnalysisConsentVersion !== undefined && input.privateAnalysisConsentVersion !== null && privateAnalysisConsentVersion === null) return null;
  const settings = {
    ...(typeof input.enabled === "boolean" ? { enabled: input.enabled } : {}),
    ...(typeof input.analysisEnabled === "boolean" ? { analysisEnabled: input.analysisEnabled } : {}),
    ...(typeof input.commentEnabled === "boolean" ? { commentEnabled: input.commentEnabled } : {}),
    ...(typeof input.saveReportsEnabled === "boolean" ? { saveReportsEnabled: input.saveReportsEnabled } : {}),
    ...(typeof input.slackNotificationsEnabled === "boolean" ? { slackNotificationsEnabled: input.slackNotificationsEnabled } : {}),
    ...(llmAnalysisMode ? { llmAnalysisMode } : {}),
    ...(isReportLanguage(input.reportLanguage) ? { reportLanguage: input.reportLanguage } : {}),
    ...(input.llmAnalysisMode === "essential" || input.hybridPlannerConsentVersion === null
      ? { hybridPlannerConsentVersion: null }
      : hybridPlannerConsentVersion !== undefined
        ? { hybridPlannerConsentVersion }
        : {}),
    ...(input.privateAnalysisConsentVersion === null ? { privateAnalysisConsentVersion: null } : privateAnalysisConsentVersion ? { privateAnalysisConsentVersion } : {})
  };

  if (!tenantId || !installationId || !repositoryId || Object.keys(settings).length === 0) {
    return null;
  }

  return {
    tenantId,
    installationId,
    repositoryId,
    settings
  };
}

function normalizeOptionalLlmAnalysisMode(value: unknown): LlmAnalysisMode | undefined | null {
  if (value === undefined) return undefined;
  if (value === "essential" || value === "enhanced") return value;
  return null;
}

function normalizeOptionalHybridPlannerConsentVersion(value: unknown): HybridPlannerConsentVersion | undefined | null {
  if (value === undefined || value === null) return undefined;
  return value === HYBRID_PLANNER_CONSENT_VERSION ? value : null;
}

function normalizeOptionalPrivateAnalysisConsentVersion(value: unknown): PrivateAnalysisConsentVersion | undefined | null {
  if (value === undefined || value === null) return undefined;
  return value === PRIVATE_ANALYSIS_CONSENT_VERSION ? value : null;
}

function normalizeOptionalRepositoryPrivate(value: unknown): boolean | undefined | null {
  if (value === undefined || value === null) return undefined;
  return typeof value === "boolean" ? value : null;
}

function applyTenantRepositoryGrantSettings(
  grant: TenantRepositoryGrant,
  settings: TenantRepositoryGrantSettings
): TenantRepositoryGrant | null {
  const effectiveMode = settings.llmAnalysisMode ?? grant.llmAnalysisMode ?? "essential";
  const requestedConsent = settings.hybridPlannerConsentVersion;
  if (settings.privateAnalysisConsentVersion === PRIVATE_ANALYSIS_CONSENT_VERSION && grant.repositoryPrivate !== true) return null;
  if (grant.repositoryPrivate === true && settings.analysisEnabled === true && settings.privateAnalysisConsentVersion !== PRIVATE_ANALYSIS_CONSENT_VERSION && grant.privateAnalysisConsentVersion !== PRIVATE_ANALYSIS_CONSENT_VERSION) return null;
  if (requestedConsent === HYBRID_PLANNER_CONSENT_VERSION && (effectiveMode !== "enhanced" || grant.repositoryPrivate !== true)) {
    return null;
  }
  const { hybridPlannerConsentVersion: _ignored, privateAnalysisConsentVersion: _privateIgnored, ...withoutConsent } = { ...grant, ...settings };
  if (grant.repositoryPrivate === true && settings.privateAnalysisConsentVersion === null) withoutConsent.analysisEnabled = false;
  const privateConsent = settings.privateAnalysisConsentVersion === null ? {} : settings.privateAnalysisConsentVersion === PRIVATE_ANALYSIS_CONSENT_VERSION ? { privateAnalysisConsentVersion: PRIVATE_ANALYSIS_CONSENT_VERSION } : grant.privateAnalysisConsentVersion ? { privateAnalysisConsentVersion: grant.privateAnalysisConsentVersion } : {};
  if (effectiveMode !== "enhanced") return { ...withoutConsent, ...privateConsent };
  if (settings.llmAnalysisMode === "enhanced") {
    return requestedConsent === HYBRID_PLANNER_CONSENT_VERSION
      ? { ...withoutConsent, ...privateConsent, hybridPlannerConsentVersion: HYBRID_PLANNER_CONSENT_VERSION }
      : { ...withoutConsent, ...privateConsent };
  }
  if (requestedConsent === HYBRID_PLANNER_CONSENT_VERSION) {
    return { ...withoutConsent, ...privateConsent, hybridPlannerConsentVersion: HYBRID_PLANNER_CONSENT_VERSION };
  }
  if (requestedConsent === null) return { ...withoutConsent, ...privateConsent };
  return grant.hybridPlannerConsentVersion ? { ...withoutConsent, ...privateConsent, hybridPlannerConsentVersion: grant.hybridPlannerConsentVersion } : { ...withoutConsent, ...privateConsent };
}

function decisionForGrant(grant: TenantRepositoryGrant, env: NodeJS.ProcessEnv): TenantRepositoryGrantDecision {
  if (isTenantDeletionActive({ tenantId: grant.tenantId }, env)) {
    return {
      enabled: true,
      required: true,
      grant,
      reason: "tenant-deletion-active"
    };
  }

  if (!grant.enabled) {
    return {
      enabled: true,
      required: true,
      grant,
      reason: "grant-disabled"
    };
  }

  if (!grant.analysisEnabled) {
    return {
      enabled: true,
      required: true,
      grant,
      reason: "analysis-disabled"
    };
  }

  if (grant.repositoryPrivate === true && grant.privateAnalysisConsentVersion !== PRIVATE_ANALYSIS_CONSENT_VERSION) {
    return { enabled: true, required: true, grant, reason: "private-consent-required" };
  }

  return {
    enabled: true,
    required: true,
    grant
  };
}

function normalizeId(value: unknown): string | null {
  if (typeof value !== "string") {
    return null;
  }

  const normalized = redactSecrets(value).trim();

  return /^[a-zA-Z0-9][a-zA-Z0-9_-]{1,79}$/.test(normalized) ? normalized : null;
}

function normalizeInstallationId(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isInteger(value) || value <= 0) {
    return null;
  }

  return value;
}

function normalizeOptionalRepositoryId(value: unknown): number | null {
  if (value === undefined || value === null) return null;
  if (typeof value !== "number" || !Number.isInteger(value) || value <= 0) {
    return null;
  }

  return value;
}

function normalizeRepositoryIdList(value: unknown): number[] {
  if (!Array.isArray(value)) return [];
  const ids = value
    .map((item) => normalizeOptionalRepositoryId(item))
    .filter((item): item is number => Boolean(item));

  return Array.from(new Set(ids)).slice(0, 500);
}

function countFromContentRange(value: string | null): number | null {
  if (!value) return null;
  const total = value.split("/").at(1);
  if (!total || total === "*") return null;
  const count = Number(total);
  return Number.isInteger(count) && count >= 0 ? count : null;
}

function normalizeRepositoryFullName(value: unknown): string | null {
  if (typeof value !== "string") {
    return null;
  }

  const normalized = redactSecrets(value).trim();

  return /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(normalized) ? normalized : null;
}

function sameRepositoryGrant(
  grant: TenantRepositoryGrant,
  input: { repositoryFullName: string; repositoryId?: number }
): boolean {
  if (grant.repositoryId && input.repositoryId) {
    return grant.repositoryId === input.repositoryId;
  }

  return grant.repositoryFullName.toLowerCase() === input.repositoryFullName.toLowerCase();
}

function tenantGrantKey(installationId: number, repositoryFullName: string, repositoryId?: number): string {
  return repositoryId
    ? `${installationId}:repo-id:${repositoryId}`
    : `${installationId}:repo-name:${repositoryFullName.toLowerCase()}`;
}

function tenantGrantMemoryStore() {
  const globalStore = globalThis as GlobalWithTenantGrants;
  globalStore.__agentproofTenantRepositoryGrants ??= new Map<string, TenantRepositoryGrant>();

  return globalStore.__agentproofTenantRepositoryGrants;
}

function findMemoryTenantRepositoryGrant(input: { tenantId: string; installationId: number; repositoryId: number }) {
  return Array.from(tenantGrantMemoryStore().values()).find((grant) =>
    grant.tenantId === input.tenantId &&
    grant.installationId === input.installationId &&
    grant.repositoryId === input.repositoryId
  );
}

function disableMemoryTenantRepositoryGrants(input: { installationId: number; repositoryIds?: number[] }): TenantRepositoryGrantDisableResult {
  const repositoryIds = input.repositoryIds ? new Set(input.repositoryIds) : undefined;
  const updated: TenantRepositoryGrant[] = [];

  for (const grant of tenantGrantMemoryStore().values()) {
    if (grant.installationId !== input.installationId) continue;
    if (repositoryIds && (!grant.repositoryId || !repositoryIds.has(grant.repositoryId))) continue;

    const next = {
      ...grant,
      enabled: false,
      analysisEnabled: false,
      commentEnabled: false,
      saveReportsEnabled: false,
      slackNotificationsEnabled: false
    };
    tenantGrantMemoryStore().set(tenantGrantKey(next.installationId, next.repositoryFullName, next.repositoryId), next);
    updated.push(next);
  }

  return {
    updatedCount: updated.length,
    grants: updated.sort(compareTenantRepositoryGrants)
  };
}

function disableMemoryTenantRepositoryGrantsForTenant(tenantId: string): number {
  let disabledCount = 0;

  for (const grant of tenantGrantMemoryStore().values()) {
    if (grant.tenantId !== tenantId) continue;

    const next = {
      ...grant,
      enabled: false,
      analysisEnabled: false,
      commentEnabled: false,
      saveReportsEnabled: false,
      slackNotificationsEnabled: false
    };
    tenantGrantMemoryStore().set(tenantGrantKey(next.installationId, next.repositoryFullName, next.repositoryId), next);
    disabledCount += 1;
  }

  return disabledCount;
}

function compareTenantRepositoryGrants(left: TenantRepositoryGrant, right: TenantRepositoryGrant): number {
  const byName = left.repositoryFullName.localeCompare(right.repositoryFullName);
  if (byName !== 0) return byName;

  return (left.repositoryId ?? 0) - (right.repositoryId ?? 0);
}

function truthy(value: string | undefined): boolean {
  return /^(1|true|yes|on)$/i.test(value?.trim() ?? "");
}

function trimTrailingSlash(value: string): string {
  return value.replace(/\/+$/, "");
}
