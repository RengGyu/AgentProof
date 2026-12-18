import { GitHubAppTokenError } from "@/lib/github-app";
import { GitHubInstallationStoreError, upsertTenantGitHubInstallation } from "@/lib/github-installations";
import { normalizeInstallationId, normalizeRepositoryId } from "@/lib/github-onboarding";
import {
  fetchInstallationRepositories,
  GitHubOnboardingRepositoryFetchError,
  grantSelectedRepository,
  selectRepositoryLlmAnalysisMode,
  tenantRepositorySetupUnavailableResponse,
  type RepositoryGrantRequest
} from "@/lib/github-repository-setup";
import { noStoreJson, parseJsonSafely } from "@/lib/http";
import { createMobileGitHubInstallUrl, proveMobileInstallationOwner } from "@/lib/mobile-github-onboarding";
import { canUsePrivilegedTenantAccess } from "@/lib/tenant-admin-access";
import { TenantAuthStoreError } from "@/lib/tenant-auth";
import { getTenantControlPlaneSettings } from "@/lib/tenant-control-plane";
import { assertTenantDeletionNotActiveAsync, TenantDeletionStateError } from "@/lib/tenant-deletion-state";
import { resolveWorkspaceAccess, validWorkspaceMutation } from "./access";

/**
 * GitHub App setup for the app's bearer session.  The tenant comes only from
 * that session, with the owner/admin and deletion checks the web route uses.
 * In place of the web's activation cookie, every step re-proves that the
 * installation sits on the member's own GitHub account.
 */
type Authorized = { ok: true; tenantId: string; memberId?: string } | { ok: false; response: Response };

export async function startMobileGitHubInstall(request: Request): Promise<Response> {
  const auth = await authorize(request);
  if (!auth.ok) return auth.response;
  const installUrl = createMobileGitHubInstallUrl();
  if (!installUrl) return noStoreJson({ error: "GitHub App onboarding is not configured.", code: "github_onboarding_not_configured" }, { status: 501 });
  return noStoreJson({ ok: true, installUrl, next: "install_github_app" });
}

export async function listMobileInstallationRepositories(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const installationId = normalizeInstallationId(url.searchParams.get("installationId") ?? url.searchParams.get("installation_id"));
  if (!installationId) return noStoreJson({ error: "GitHub App installation id is required.", code: "github_onboarding_installation_required" }, { status: 422 });
  const auth = await authorize(request);
  if (!auth.ok) return auth.response;
  const owner = await ownedInstallation(installationId, auth.memberId);
  if (!owner.ok) return owner.response;
  const repositories = await installationRepositories(installationId);
  if (repositories instanceof Response) return repositories;
  return noStoreJson({ ok: true, tenantId: auth.tenantId, installationId, repositories, next: "choose_one_repository" });
}

export async function connectMobileInstallationRepository(request: Request): Promise<Response> {
  if (!getTenantControlPlaneSettings().enabled) {
    return noStoreJson({ error: "Tenant control plane must be enabled before repository grants can be created.", code: "github_onboarding_tenant_control_required" }, { status: 409 });
  }
  const body = parseJsonSafely<RepositoryGrantRequest & { installationId?: unknown; repositoryId?: unknown; llmAnalysisMode?: unknown }>(await request.text());
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return noStoreJson({ error: "Repository selection request must be a JSON object.", code: "github_onboarding_payload_invalid" }, { status: 400 });
  }
  const installationId = normalizeInstallationId(body.installationId);
  const repositoryId = normalizeRepositoryId(body.repositoryId);
  if (!installationId || !repositoryId) {
    return noStoreJson({ error: "A valid installation id and repository id are required.", code: "github_onboarding_repository_required" }, { status: 422 });
  }
  const auth = await authorize(request);
  if (!auth.ok) return auth.response;
  const owner = await ownedInstallation(installationId, auth.memberId);
  if (!owner.ok) return owner.response;
  const repositories = await installationRepositories(installationId);
  if (repositories instanceof Response) return repositories;
  const selected = repositories.find((repository) => repository.id === repositoryId);
  if (!selected) {
    return noStoreJson({ error: "Selected repository is not available to this GitHub App installation.", code: "github_onboarding_repository_not_installed" }, { status: 422 });
  }
  const llmAnalysisMode = selectRepositoryLlmAnalysisMode(selected.private, body.llmAnalysisMode);
  if (!llmAnalysisMode) return noStoreJson({ error: "Repository analysis mode is invalid.", code: "github_onboarding_analysis_mode_invalid" }, { status: 422 });
  try {
    const ownership = await upsertTenantGitHubInstallation({
      tenantId: auth.tenantId,
      installationId,
      accountId: owner.accountId,
      accountLogin: owner.accountLogin,
      accountType: owner.accountType,
      status: "active"
    });
    if (!ownership.configured || ownership.count !== 1) throw new GitHubInstallationStoreError("GitHub installation ownership storage is required for public onboarding.");
  } catch (error) {
    if (!(error instanceof GitHubInstallationStoreError)) throw error;
    const conflict = error.message === "GitHub installation metadata is already assigned to another tenant.";
    return noStoreJson(conflict
      ? { error: "This GitHub App installation belongs to another workspace.", code: "github_installation_tenant_conflict" }
      : { error: "GitHub App installation storage is unavailable.", code: "github_installation_metadata_store_unavailable" }, { status: conflict ? 409 : 503 });
  }
  return grantSelectedRepository(auth.tenantId, installationId, selected, llmAnalysisMode, body);
}

async function authorize(request: Request): Promise<Authorized> {
  // 401 here ends the app sign-in, so it is kept for a missing, expired or revoked bearer.
  const unauthorized = { ok: false as const, response: noStoreJson({ error: "GitHub App onboarding requires valid tenant authorization.", code: "github_onboarding_invite_required" }, { status: 401 }) };
  if (!validWorkspaceMutation(request, "mobile")) return unauthorized;
  let access;
  try { access = await resolveWorkspaceAccess(request, "mobile"); }
  catch (error) {
    if (!(error instanceof TenantAuthStoreError)) throw error;
    return { ok: false, response: noStoreJson({ error: "Tenant session store is unavailable.", code: "tenant_auth_store_unavailable" }, { status: 503 }) };
  }
  if (!access.authorized || !access.tenantId) return unauthorized;
  if (!canUsePrivilegedTenantAccess(access)) {
    return { ok: false, response: noStoreJson({ error: "GitHub App onboarding requires an owner or admin role.", code: "github_onboarding_role_required" }, { status: 403 }) };
  }
  try { await assertTenantDeletionNotActiveAsync({ tenantId: access.tenantId }); }
  catch (error) {
    if (error instanceof TenantDeletionStateError) return { ok: false, response: tenantRepositorySetupUnavailableResponse(error) };
    throw error;
  }
  return { ok: true, tenantId: access.tenantId, memberId: access.memberId };
}

async function ownedInstallation(installationId: number, memberId?: string) {
  try {
    const proof = await proveMobileInstallationOwner({ installationId, memberId });
    if (proof.ok) return proof;
  } catch (error) {
    if (!(error instanceof GitHubAppTokenError)) throw error;
    return { ok: false as const, response: noStoreJson({ error: "GitHub App installation could not be checked.", code: "github_installation_lookup_failed" }, { status: 502 }) };
  }
  // 403, not 401: a foreign installation must not end the app sign-in.
  return { ok: false as const, response: noStoreJson({ error: "Only an installation on your own GitHub account can be connected from the app.", code: "github_installation_owner_required" }, { status: 403 }) };
}

async function installationRepositories(installationId: number) {
  try { return await fetchInstallationRepositories(installationId); }
  catch (error) {
    if (error instanceof GitHubOnboardingRepositoryFetchError || error instanceof GitHubAppTokenError) {
      return noStoreJson({ error: "GitHub App installation repositories could not be fetched.", code: "github_onboarding_repository_fetch_failed" }, { status: 502 });
    }
    throw error;
  }
}
