import { createGitHubInstallationAccessToken } from "@/lib/github-app";
import { normalizeGitHubInstallationRepositories, type GitHubOnboardingRepository } from "@/lib/github-onboarding";
import { noStoreJson } from "@/lib/http";
import { createTenantRepositoryGrant, resolveTenantRepositoryLlmAnalysisMode, TenantControlPlaneStoreError } from "@/lib/tenant-control-plane";
import { TenantDeletionStateError } from "@/lib/tenant-deletion-state";

/**
 * Repository listing and grant steps shared by the web onboarding route (cookie
 * session + activation cookie) and the app route (bearer + installation owner
 * proof). Callers authorize the tenant and installation first.
 */
export interface RepositoryGrantRequest {
  saveReportsEnabled?: unknown;
  commentEnabled?: unknown;
  hybridPlannerConsent?: unknown;
  privateAnalysisConsent?: unknown;
}

export async function grantSelectedRepository(
  tenantId: string,
  installationId: number,
  selected: GitHubOnboardingRepository,
  llmAnalysisMode: "essential" | "enhanced",
  body: RepositoryGrantRequest
): Promise<Response> {
  try {
    const grant = await createTenantRepositoryGrant({
      tenantId,
      installationId,
      repositoryId: selected.id,
      repositoryFullName: selected.fullName,
      repositoryPrivate: selected.private,
      enabled: true,
      analysisEnabled: selected.private ? body.privateAnalysisConsent === true : true,
      saveReportsEnabled: body.saveReportsEnabled === true,
      commentEnabled: body.commentEnabled === true,
      llmAnalysisMode,
      hybridPlannerConsentVersion: selected.private && body.hybridPlannerConsent === true && llmAnalysisMode === "enhanced"
        ? "2026-08-12.v1"
        : undefined,
      privateAnalysisConsentVersion: selected.private && body.privateAnalysisConsent === true ? "2026-09-24.v1" : undefined
    });

    return noStoreJson({
      ok: true,
      tenantId: grant.tenantId,
      installationId: grant.installationId,
      repositoryId: grant.repositoryId,
      repositoryFullName: grant.repositoryFullName,
      settings: {
        analysisEnabled: grant.analysisEnabled,
        saveReportsEnabled: grant.saveReportsEnabled,
        commentEnabled: grant.commentEnabled,
        llmAnalysisMode: resolveTenantRepositoryLlmAnalysisMode(grant),
        hybridPlannerConsentVersion: grant.hybridPlannerConsentVersion ?? null,
        privateAnalysisConsentVersion: grant.privateAnalysisConsentVersion ?? null
      },
      privacy: "grant-metadata-only",
      next: grant.analysisEnabled ? "webhook_analysis_enabled_for_repository" : "private_analysis_off"
    });
  } catch (error) {
    if (error instanceof TenantDeletionStateError) {
      return tenantRepositorySetupUnavailableResponse(error);
    }

    if (error instanceof TenantControlPlaneStoreError) {
      return noStoreJson({
        error: "Tenant repository grant store is unavailable.",
        code: "github_onboarding_grant_store_unavailable"
      }, { status: 503 });
    }

    throw error;
  }
}

export function selectRepositoryLlmAnalysisMode(privateRepository: boolean, requested: unknown): "essential" | "enhanced" | undefined {
  if (!privateRepository) return "enhanced";
  if (requested === undefined) return "essential";
  return requested === "essential" || requested === "enhanced" ? requested : undefined;
}

export async function fetchInstallationRepositories(installationId: number) {
  const token = await createGitHubInstallationAccessToken(installationId);
  const repositories = [];

  for (let page = 1; page <= 5; page += 1) {
    const response = await fetch(`https://api.github.com/installation/repositories?per_page=100&page=${page}`, {
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${token}`,
        "X-GitHub-Api-Version": "2022-11-28"
      },
      cache: "no-store"
    });

    if (!response.ok) {
      throw new GitHubOnboardingRepositoryFetchError();
    }

    const pageRepositories = normalizeGitHubInstallationRepositories(await response.json());
    repositories.push(...pageRepositories);

    if (pageRepositories.length < 100) {
      break;
    }
  }

  return repositories.slice(0, 500);
}

export class GitHubOnboardingRepositoryFetchError extends Error {
  constructor() {
    super("GitHub App installation repositories could not be fetched.");
    this.name = "GitHubOnboardingRepositoryFetchError";
  }
}

export function tenantRepositorySetupUnavailableResponse(error: TenantDeletionStateError) {
  const status = error.message.includes("Supabase") || error.message.includes("HTTP") || error.message.includes("invalid")
    ? 503
    : 409;

  return noStoreJson({
    error: "Tenant repository setup is unavailable.",
    code: "github_onboarding_tenant_unavailable"
  }, { status });
}
