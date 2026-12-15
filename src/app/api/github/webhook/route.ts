import {scheduleAnalysisJobWake} from "@/lib/analysis-job-wake";
import { PaidBudgetError, withPaidAnalysis, assertPaidAnalysisAllowed } from "@/lib/paid-budget";
import { resolveNavigationProvider } from "@/lib/gemini-navigation";
import { enrichReviewNavigation } from "@/lib/review-intent";
import { buildGitHubPullRequestInput, fetchGitHubPullRequestAnchor, collectReviewArtifacts } from "@/lib/github";
import {
  AnalysisJobQueueError,
  enqueueAnalysisJob,
  listAnalysisJobIdsForHead,
  getAnalysisJobQueueStatus
} from "@/lib/analysis-jobs";
import {
  getAuditLogStoreStatus,
  recordAuditEvent,
  recordHybridPlannerTelemetry,
  type AuditEventAction,
  type AuditEventResult
} from "@/lib/audit-log";
import {
  completeGitHubWebhookDelivery,
  createGitHubInstallationAccessToken,
  failGitHubWebhookDelivery,
  GitHubWebhookIdempotencyError,
  getGitHubAppAutomationSettings,
  getGitHubAppConfigStatus,
  isGitHubAppRepoAllowed,
  normalizeGitHubWebhookEvent,
  reserveGitHubWebhookDelivery,
  shouldHandlePullRequestAction,
  verifyGitHubWebhookSignature
} from "@/lib/github-app";
import {
  GitHubInstallationStoreError,
  markTenantGitHubInstallationStatus
} from "@/lib/github-installations";
import {
  createAutomationSavedReport,
  postGitHubAppMarkerComment
} from "@/lib/github-app-side-effects";
import { noStoreJson, parseJsonSafely, utf8ByteLength } from "@/lib/http";
import {
  billingBetaPublicReason,
  BillingBetaStoreError,
  evaluateBillingBetaGate
} from "@/lib/billing-beta";
import { redactSecrets } from "@/lib/redact";
import { resolveRuntimeReportValidation } from "@/lib/report-runtime-validation";
import { SavedReportStoreError } from "@/lib/server-report-store";
import type { PullRequestInput, VerificationReport } from "@/lib/types";
import {
  assertSlackReportNotificationConfigured,
  sendSlackReportSummary,
  SlackNotificationError
} from "@/lib/slack";
import {
  authorizeTenantRepositoryGrantAsync,
  disableTenantRepositoryGrantsForInstallation,
  disableTenantRepositoryGrantsForRepositories,
  getTenantControlPlaneSettings,
  tenantGrantPublicReason,
  TenantControlPlaneStoreError
} from "@/lib/tenant-control-plane";
import { TenantDeletionStateError } from "@/lib/tenant-deletion-state";
import {
  clampTenantPlanSideEffects,
  readUsageQuotaPlanCapabilities,
  reserveTenantAnalysisLimit,
  reserveUsageQuota,
  tenantAnalysisLimitMessage,
  usageQuotaPublicReason,
  UsageQuotaStoreError,
  type UsageQuotaReservation
} from "@/lib/usage-quota";
import { generateVerificationReportV2FromInput } from "@/lib/verifier";
import {
  enrichReportWithHybridPlanning,
  enrichReportWithOpenAISemantics
} from "@/lib/llm-semantic-runtime";
import { evaluateHybridPlannerGate } from "@/lib/hybrid-planner-consent";
import { isPrivateAnalysisGrantCurrent } from "@/lib/github-analysis-access";
import {
  createHybridPlannerGateReader,
  readHybridPlannerTenantAllowlist
} from "@/lib/hybrid-planner-runtime";
import { readGitHubRepositoryPrivate } from "@/lib/github-repository-visibility";
import { submitHybridPlannerWithOpenAI } from "@/lib/openai-semantic";
import { after } from "next/server";

const ALLOWED_EVENTS = new Set(["pull_request", "check_run", "check_suite", "status", "ping", "installation", "installation_repositories"]);
const MAX_WEBHOOK_BODY_BYTES = 400_000;
export const maxDuration = 300;

export async function POST(request: Request) {
  try {
    return await withPaidAnalysis(`webhook:${request.headers.get("x-github-delivery") ?? "missing-delivery"}`, () => handlePost(request));
  } catch (error) {
    if (error instanceof PaidBudgetError) return noStoreJson({error:error.message,code:error.code},{status:503});
    throw error;
  }
}


async function handlePost(request: Request) {
  const webhookSecret = process.env.GITHUB_WEBHOOK_SECRET ?? "";

  if (!webhookSecret.trim()) {
    return noStoreJson({
      error: "GitHub App webhook is not configured.",
      code: "github_webhook_not_configured"
    }, { status: 501 });
  }

  const contentLength = Number(request.headers.get("content-length") ?? 0);

  if (contentLength > MAX_WEBHOOK_BODY_BYTES) {
    return noStoreJson({ error: "GitHub webhook payload is too large." }, { status: 413 });
  }

  const rawBody = await request.text();

  if (utf8ByteLength(rawBody) > MAX_WEBHOOK_BODY_BYTES) {
    return noStoreJson({ error: "GitHub webhook payload is too large." }, { status: 413 });
  }

  if (!verifyGitHubWebhookSignature(rawBody, request.headers.get("x-hub-signature-256"), webhookSecret)) {
    return noStoreJson({ error: "Invalid GitHub webhook signature." }, { status: 401 });
  }

  const meta = normalizeGitHubWebhookEvent(request.headers);
  if (!ALLOWED_EVENTS.has(meta.event)) {
    return noStoreJson({
      ok: true,
      ignored: true,
      dryRun: true,
      event: safeWebhookString(meta.event),
      delivery: safeWebhookString(meta.delivery),
      automationEnabled: false,
      note: "Event ignored. Automated GitHub App actions are disabled."
    });
  }

  const payload = parseJsonSafely<Record<string, unknown>>(rawBody);

  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return noStoreJson({ error: "GitHub webhook payload must be a JSON object." }, { status: 400 });
  }

  const settings = getGitHubAppAutomationSettings();
  const action = safeWebhookString(typeof payload?.action === "string" ? payload.action : undefined);
  const smokeControls = getGitHubAppSmokeControls(payload);

  if (isInstallationLifecycleEvent(meta.event)) {
    return handleInstallationLifecycle(payload, {
      delivery: meta.delivery,
      event: meta.event,
      action
    });
  }

  const completedHeadEvent = (meta.event === "check_suite" && action === "completed") ||
    (meta.event === "status" && ["success", "failure", "error"].includes(getString(payload, "state") ?? ""));
  if (completedHeadEvent && settings.enabled) {
    const installationId = getNumber(getNestedRecord(payload, "installation"), "id");
    const repositoryId = getNumber(getNestedRecord(payload, "repository"), "id");
    const headSha = meta.event === "status" ? getString(payload, "sha") : getString(getNestedRecord(payload, "check_suite"), "head_sha");
    if (!installationId || !repositoryId || !headSha || !isGitHubSha(headSha)) {
      return noStoreJson({ error: "GitHub CI completion metadata is invalid.", code: "github_app_ci_payload_invalid", willAnalyze: false, willComment: false }, { status: 422 });
    }
    try {
      const jobIds = await listAnalysisJobIdsForHead({ installationId, repositoryId, headSha });
      for (const jobId of jobIds) scheduleAnalysisJobWake(jobId, request.url);
      return noStoreJson({ ok: true, accepted: true, event: meta.event }, { status: 202 });
    } catch (error) {
      if (!(error instanceof AnalysisJobQueueError)) throw error;
      return noStoreJson({ error: "Analysis job queue is unavailable.", code: "github_app_analysis_queue_unavailable", willAnalyze: false, willComment: false }, { status: 503 });
    }
  }

  if (meta.event === "check_run" && action === "completed" && settings.enabled) {
    const normalizedPayload = pullRequestPayloadFromCompletedCheckRun(payload);
    if (!normalizedPayload) {
      return noStoreJson({
        error: "GitHub check_run webhook payload is missing a single linked pull request or required automation metadata.",
        code: "github_app_check_run_payload_invalid",
        willAnalyze: false,
        willComment: false
      }, { status: 422 });
    }

    const automationContext = {
      requestUrl: request.url,
      delivery: meta.delivery,
      event: meta.event,
      action: "check_run_completed",
      // Signed body content only: x-github-delivery is outside the HMAC.
      idempotencyScope: `check_run:${normalizedPayload.checkRunId}`,
      commentEnabled: false,
      saveReportsEnabled: settings.saveReportsEnabled && !smokeControls.suppressSavedReport,
      legacyRepoAllowed: isGitHubAppRepoAllowed(getString(getNestedRecord(payload, "repository"), "full_name"), settings)
    };

    if (process.env.VERCEL === "1") {
      after(() => withPaidAnalysis(`webhook:${meta.delivery}`, () => handlePullRequestAutomation(normalizedPayload.payload, automationContext)).then(() => undefined));
      return noStoreJson({
        ok: true,
        accepted: true,
        deferred: true,
        dryRun: false,
        event: safeWebhookString(meta.event),
        delivery: safeWebhookString(meta.delivery),
        action: "check_run_completed",
        automationEnabled: true,
        willAnalyze: true,
        willComment: false,
        note: "Completed Check analysis was accepted for background processing."
      }, { status: 202 });
    }

    return handlePullRequestAutomation(normalizedPayload.payload, automationContext);
  }

  if (meta.event !== "pull_request" || !settings.enabled) {
    return noStoreJson({
      ok: true,
      accepted: true,
      dryRun: true,
      event: safeWebhookString(meta.event),
      delivery: safeWebhookString(meta.delivery),
      action,
      automationEnabled: false,
      willAnalyze: false,
      willComment: false,
      summary: buildWebhookDryRunSummary(payload),
      note: "Webhook verified. Automated GitHub App actions stay disabled until automation is explicitly enabled for an allowed repository."
    });
  }

  return handlePullRequestAutomation(payload, {
    requestUrl: request.url,
    delivery: meta.delivery,
    event: meta.event,
    action,
    commentEnabled: settings.commentEnabled && !smokeControls.suppressComment,
    saveReportsEnabled: settings.saveReportsEnabled && !smokeControls.suppressSavedReport,
    legacyRepoAllowed: isGitHubAppRepoAllowed(getString(getNestedRecord(payload, "repository"), "full_name"), settings)
  });
}

async function handleInstallationLifecycle(
  payload: Record<string, unknown>,
  context: {
    delivery: string;
    event: string;
    action: string | undefined;
  }
) {
  if (!getTenantControlPlaneSettings().enabled) {
    return noStoreJson({
      ok: true,
      accepted: true,
      dryRun: true,
      event: safeWebhookString(context.event),
      delivery: safeWebhookString(context.delivery),
      action: context.action,
      automationEnabled: false,
      willAnalyze: false,
      willComment: false,
      note: "GitHub App lifecycle webhook verified. Tenant control is disabled, so repository grants were not changed."
    });
  }

  const lifecycle = parseInstallationLifecyclePayload(payload, context.event, context.action);
  if (!lifecycle) {
    return noStoreJson({
      error: "GitHub App lifecycle webhook payload is missing required installation metadata.",
      code: "github_app_lifecycle_payload_invalid",
      willAnalyze: false,
      willComment: false
    }, { status: 422 });
  }

  if (!lifecycle.shouldDisable) {
    await recordInstallationLifecycleAuditEvent(lifecycle.auditAction, "skipped", lifecycle, context, {
      statusCode: 200,
      code: "github_app_lifecycle_no_grant_change"
    });

    return noStoreJson({
      ok: true,
      accepted: true,
      ignored: true,
      dryRun: false,
      event: safeWebhookString(context.event),
      delivery: safeWebhookString(context.delivery),
      action: context.action,
      automationEnabled: false,
      willAnalyze: false,
      willComment: false,
      disabledGrantCount: 0,
      note: "GitHub App lifecycle event did not require repository grant changes."
    });
  }

  try {
    const result = lifecycle.repositoryIds
      ? await disableTenantRepositoryGrantsForRepositories({
        installationId: lifecycle.installationId,
        repositoryIds: lifecycle.repositoryIds
      })
      : await disableTenantRepositoryGrantsForInstallation({
        installationId: lifecycle.installationId
      });
    const tenantId = uniqueTenantId(result.grants);

    if (tenantId && lifecycle.installationStatus) {
      await markTenantGitHubInstallationStatus({
        tenantId,
        installationId: lifecycle.installationId,
        accountId: lifecycle.accountId,
        accountLogin: lifecycle.accountLogin,
        accountType: lifecycle.accountType,
        status: lifecycle.installationStatus
      });
    }

    await recordInstallationLifecycleAuditEvent(lifecycle.auditAction, "completed", lifecycle, context, {
      statusCode: 200,
      code: lifecycle.code,
      tenantId
    });

    return noStoreJson({
      ok: true,
      accepted: true,
      dryRun: false,
      event: safeWebhookString(context.event),
      delivery: safeWebhookString(context.delivery),
      action: context.action,
      automationEnabled: false,
      willAnalyze: false,
      willComment: false,
      installationId: lifecycle.installationId,
      disabledGrantCount: result.updatedCount,
      privacy: "grant-metadata-only",
      note: lifecycle.repositoryIds
        ? "Removed GitHub App repository access disabled matching DiffEvidence repository grants."
        : "GitHub App installation lifecycle disabled matching DiffEvidence repository grants."
    });
  } catch (error) {
    if (error instanceof GitHubInstallationStoreError) {
      await recordInstallationLifecycleAuditEvent("github_app_lifecycle_store_unavailable", "failed", lifecycle, context, {
        statusCode: 503,
        code: "github_app_installation_metadata_store_unavailable"
      });

      return noStoreJson({
        error: "GitHub App installation metadata store is unavailable.",
        code: "github_app_installation_metadata_store_unavailable",
        willAnalyze: false,
        willComment: false
      }, { status: 503 });
    }

    if (error instanceof TenantControlPlaneStoreError) {
      await recordInstallationLifecycleAuditEvent("github_app_lifecycle_store_unavailable", "failed", lifecycle, context, {
        statusCode: 503,
        code: "github_app_tenant_grant_store_unavailable"
      });

      return noStoreJson({
        error: "Tenant repository grant store is unavailable.",
        code: "github_app_tenant_grant_store_unavailable",
        willAnalyze: false,
        willComment: false
      }, { status: 503 });
    }

    throw error;
  }
}

async function handlePullRequestAutomation(
  payload: Record<string, unknown>,
  context: {
    requestUrl: string;
    delivery: string;
    event: string;
    action: string | undefined;
    commentEnabled: boolean;
    saveReportsEnabled: boolean;
    legacyRepoAllowed: boolean;
    idempotencyScope?: string;
  }
) {
  if (!shouldHandlePullRequestAction(context.action) && context.action !== "check_run_completed") {
    return noStoreJson({
      ok: true,
      ignored: true,
      dryRun: false,
      event: safeWebhookString(context.event),
      delivery: safeWebhookString(context.delivery),
      action: context.action,
      automationEnabled: true,
      willAnalyze: false,
      willComment: false,
      note: "Pull request action ignored by DiffEvidence automation."
    });
  }

  const automation = parsePullRequestAutomationPayload(payload);
  if (!automation) {
    return noStoreJson({
      error: "GitHub pull_request webhook payload is missing required automation fields or has mismatched repository metadata.",
      code: "github_app_payload_invalid",
      willAnalyze: false,
      willComment: false
    }, { status: 422 });
  }

  let tenantGrant;
  try {
    tenantGrant = await authorizeTenantRepositoryGrantAsync({
      installationId: automation.installationId,
      repositoryFullName: automation.repositoryFullName,
      repositoryId: automation.repositoryId
    });
  } catch (error) {
    if (error instanceof TenantControlPlaneStoreError) {
      await recordWebhookAuditEvent("github_app_grant_store_unavailable", "failed", automation, context, {
        statusCode: 503,
        code: "github_app_tenant_grant_store_unavailable"
      });

      return noStoreJson({
        error: "Tenant repository grant store is unavailable.",
        code: "github_app_tenant_grant_store_unavailable",
        willAnalyze: false,
        willComment: false
      }, { status: 503 });
    }

    if (error instanceof TenantDeletionStateError) {
      await recordWebhookAuditEvent("github_app_grant_store_unavailable", "failed", automation, context, {
        statusCode: 503,
        code: "github_app_tenant_guard_unavailable"
      });

      return noStoreJson({
        error: "Tenant repository guard is unavailable.",
        code: "github_app_tenant_guard_unavailable",
        willAnalyze: false,
        willComment: false
      }, { status: 503 });
    }

    throw error;
  }

  if (tenantGrant.enabled && tenantGrant.reason) {
    const status = tenantGrant.reason === "invalid-grants" ? 503 : 200;
    const body = {
      ok: tenantGrant.reason !== "invalid-grants",
      ignored: tenantGrant.reason !== "invalid-grants" ? true : undefined,
      dryRun: false,
      event: safeWebhookString(context.event),
      delivery: safeWebhookString(context.delivery),
      action: context.action,
      automationEnabled: true,
      willAnalyze: false,
      willComment: false,
      code: tenantGrant.reason === "invalid-grants"
        ? "github_app_tenant_grants_invalid"
        : "github_app_tenant_grant_required",
      note: tenantGrantPublicReason(tenantGrant.reason)
    };

    await recordWebhookAuditEvent("github_app_grant_denied", status === 503 ? "failed" : "blocked", automation, context, {
      tenantId: tenantGrant.grant?.tenantId,
      statusCode: status,
      code: body.code
    });

    return noStoreJson(body, { status });
  }

  if (automation.repositoryPrivate === true && tenantGrant.grant?.privateAnalysisConsentVersion !== "2026-09-24.v1") {
    return noStoreJson({ ok: true, ignored: true, willAnalyze: false, willComment: false, code: "private-consent-required", note: "Private repository analysis is off until its code-analysis notice is accepted." });
  }

  if (!tenantGrant.enabled && !context.legacyRepoAllowed) {
    await recordWebhookAuditEvent("github_app_grant_denied", "blocked", automation, context, {
      statusCode: 200,
      code: "github_app_repo_not_allowed"
    });

    return noStoreJson({
      ok: true,
      ignored: true,
      dryRun: false,
      event: safeWebhookString(context.event),
      delivery: safeWebhookString(context.delivery),
      action: context.action,
      automationEnabled: true,
      willAnalyze: false,
      willComment: false,
      note: "Repository is not in AGENTPROOF_GITHUB_APP_ALLOWED_REPOS."
    });
  }

  const appStatus = getGitHubAppConfigStatus();
  if (!appStatus.ready) {
    await recordWebhookAuditEvent("github_app_not_ready", "blocked", automation, context, {
      tenantId: tenantGrant.grant?.tenantId,
      statusCode: 503,
      code: "github_app_not_ready"
    });

    return noStoreJson({
      error: "GitHub App automation is enabled, but App credentials are incomplete or invalid.",
      code: "github_app_not_ready",
      willAnalyze: false,
      willComment: false
    }, { status: 503 });
  }

  const canonicalAnalysisKey = [
    tenantGrant.grant?.tenantId ?? "operator",
    automation.installationId,
    automation.repositoryId ?? automation.repositoryFullName.toLowerCase(),
    automation.pullRequestNumber,
    automation.headSha
  ].join(":");
  // Replay key from signed body content only (tenant, installation, repository,
  // PR, head SHA, event and action). x-github-delivery is outside the HMAC, so a
  // captured body resent with a new delivery id maps to the same key.
  const deliveryIdempotencyKey = [
    canonicalAnalysisKey,
    context.event,
    context.idempotencyScope ?? context.action
  ].join(":");
  const queueStatus = getAnalysisJobQueueStatus();
  if (queueStatus.enabled && !queueStatus.configured) {
    await recordWebhookAuditEvent("github_app_analysis_queue_unavailable", "failed", automation, context, {
      tenantId: tenantGrant.grant?.tenantId,
      statusCode: 503,
      code: "github_app_analysis_queue_unavailable"
    });

    return noStoreJson({
      error: "Analysis job queue is unavailable.",
      code: "github_app_analysis_queue_unavailable",
      willAnalyze: false,
      willComment: false
    }, { status: 503 });
  }

  if (tenantGrant.enabled) {
    try {
      const tenantId = tenantGrant.grant?.tenantId;
      const quotaPlan = readUsageQuotaPlanCapabilities({ tenantId }).plan;
      const billing = evaluateBillingBetaGate({ tenantId, quotaPlan });

      if (!billing.allowed) {
        await recordWebhookAuditEvent("github_app_billing_blocked", "blocked", automation, context, {
          tenantId,
          statusCode: 200,
          code: "github_app_billing_subscription_blocked"
        });

        return noStoreJson({
          ok: true,
          ignored: true,
          dryRun: false,
          event: safeWebhookString(context.event),
          delivery: safeWebhookString(context.delivery),
          action: context.action,
          automationEnabled: true,
          willAnalyze: false,
          willComment: false,
          code: "github_app_billing_subscription_blocked",
          note: billingBetaPublicReason(billing.reason)
        });
      }
    } catch (error) {
      if (error instanceof BillingBetaStoreError) {
        await recordWebhookAuditEvent("github_app_billing_unavailable", "failed", automation, context, {
          tenantId: tenantGrant.grant?.tenantId,
          statusCode: 503,
          code: "github_app_billing_gate_unavailable"
        });

        return noStoreJson({
          error: "Tenant billing gate is unavailable.",
          code: "github_app_billing_gate_unavailable",
          willAnalyze: false,
          willComment: false
        }, { status: 503 });
      }

      throw error;
    }

    let quota: UsageQuotaReservation;
    try {
      quota = await reserveUsageQuota({
        tenantId: tenantGrant.grant?.tenantId,
        feature: "github_app_analysis",
        idempotencyKey: canonicalAnalysisKey
      });
    } catch (error) {
      if (error instanceof UsageQuotaStoreError) {
        await recordWebhookAuditEvent("github_app_quota_unavailable", "failed", automation, context, {
          tenantId: tenantGrant.grant?.tenantId,
          statusCode: 503,
          code: "usage_quota_unavailable"
        });

        return noStoreJson({
          error: "Usage quota store is unavailable.",
          code: "usage_quota_unavailable",
          willAnalyze: false,
          willComment: false
        }, { status: 503 });
      }

      throw error;
    }

    if (!quota.allowed) {
      const invalidQuota = quota.reason === "quota-limits-invalid";
      const status = invalidQuota ? 503 : 200;
      const code = invalidQuota
        ? "github_app_tenant_quota_invalid"
        : "github_app_tenant_quota_blocked";

      await recordWebhookAuditEvent("github_app_quota_blocked", invalidQuota ? "failed" : "blocked", automation, context, {
        tenantId: tenantGrant.grant?.tenantId,
        statusCode: status,
        code
      });

      return noStoreJson({
        ok: !invalidQuota,
        ignored: !invalidQuota ? true : undefined,
        dryRun: false,
        event: safeWebhookString(context.event),
        delivery: safeWebhookString(context.delivery),
        action: context.action,
        automationEnabled: true,
        willAnalyze: false,
        willComment: false,
        code,
        note: usageQuotaPublicReason(quota.reason)
      }, { status });
    }

    // Per-tenant daily/monthly analysis limit. Redeliveries for one head share a slot.
    let analysisLimit;
    try {
      analysisLimit = await reserveTenantAnalysisLimit({
        tenantId: tenantGrant.grant?.tenantId ?? "",
        key: canonicalAnalysisKey,
        repeat: "idempotent"
      });
    } catch (error) {
      if (!(error instanceof UsageQuotaStoreError)) throw error;
      await recordWebhookAuditEvent("github_app_quota_unavailable", "failed", automation, context, {
        tenantId: tenantGrant.grant?.tenantId,
        statusCode: 503,
        code: "usage_quota_unavailable"
      });

      return noStoreJson({
        error: "Usage quota store is unavailable.",
        code: "usage_quota_unavailable",
        willAnalyze: false,
        willComment: false
      }, { status: 503 });
    }

    if (!analysisLimit.allowed) {
      await recordWebhookAuditEvent("github_app_quota_blocked", "blocked", automation, context, {
        tenantId: tenantGrant.grant?.tenantId,
        statusCode: 200,
        code: "github_app_tenant_analysis_limit"
      });

      return noStoreJson({
        ok: true,
        ignored: true,
        dryRun: false,
        event: safeWebhookString(context.event),
        delivery: safeWebhookString(context.delivery),
        action: context.action,
        automationEnabled: true,
        willAnalyze: false,
        willComment: false,
        code: "github_app_tenant_analysis_limit",
        note: tenantAnalysisLimitMessage(analysisLimit, "en")
      });
    }
  }

  let reservation;
  try {
    reservation = await reserveGitHubWebhookDelivery({
      key: deliveryIdempotencyKey,
      tenantId: tenantGrant.grant?.tenantId,
      event: context.event,
      delivery: context.delivery,
      installationId: automation.installationId,
      repositoryFullName: automation.repositoryFullName,
      pullRequestNumber: automation.pullRequestNumber,
      headSha: automation.headSha,
      action: context.action ?? "unknown"
    });
  } catch (error) {
    if (error instanceof GitHubWebhookIdempotencyError) {
      await recordWebhookAuditEvent("github_app_idempotency_unavailable", "failed", automation, context, {
        tenantId: tenantGrant.grant?.tenantId,
        statusCode: 503,
        code: "github_app_idempotency_unavailable"
      });

      return noStoreJson({
        error: "GitHub App idempotency store is unavailable.",
        code: "github_app_idempotency_unavailable",
        willAnalyze: false,
        willComment: false
      }, { status: 503 });
    }

    throw error;
  }

  if (!reservation.accepted) {
    await recordWebhookAuditEvent("github_app_duplicate_skipped", "skipped", automation, context, {
      tenantId: tenantGrant.grant?.tenantId,
      statusCode: 200,
      code: reservation.duplicateStatus === "processing" ? "duplicate_processing" : "duplicate_completed"
    });

    return noStoreJson({
      ok: true,
      accepted: true,
      duplicate: true,
      dryRun: false,
      event: safeWebhookString(context.event),
      delivery: safeWebhookString(context.delivery),
      action: context.action,
      automationEnabled: true,
      willAnalyze: false,
      willComment: false,
      analysis: {
        status: "skipped",
        repository: automation.repositoryFullName,
        pullRequestNumber: automation.pullRequestNumber,
        headSha: automation.headSha,
        reason: reservation.duplicateStatus === "processing"
          ? "Analysis is already in progress for this PR head SHA and action."
          : "Duplicate delivery for this PR head SHA and action."
      }
    });
  }

  let plannedSideEffects = {
    saveReport: context.saveReportsEnabled
      && (!tenantGrant.enabled || tenantGrant.grant?.saveReportsEnabled === true),
    comment: context.commentEnabled
      && (!tenantGrant.enabled || tenantGrant.grant?.commentEnabled === true),
    ...(tenantGrant.enabled && tenantGrant.grant?.slackNotificationsEnabled === true ? { slackSummary: true } : {})
  };

  try {
    plannedSideEffects = tenantGrant.enabled
      ? clampTenantPlanSideEffects({
        tenantId: tenantGrant.grant?.tenantId,
        saveReport: plannedSideEffects.saveReport,
        comment: plannedSideEffects.comment,
        slackSummary: plannedSideEffects.slackSummary
      })
      : plannedSideEffects;
  } catch (error) {
    if (error instanceof UsageQuotaStoreError) {
      await failGitHubWebhookDelivery({
        key: deliveryIdempotencyKey
      }, {
        code: "github_app_plan_gate_unavailable",
        summary: "Tenant plan side-effect gate is unavailable."
      }).catch(() => undefined);
      await recordWebhookAuditEvent("github_app_quota_unavailable", "failed", automation, context, {
        tenantId: tenantGrant.grant?.tenantId,
        statusCode: 503,
        code: "github_app_plan_gate_unavailable"
      });

      return noStoreJson({
        error: "Tenant plan side-effect gate is unavailable.",
        code: "github_app_plan_gate_unavailable",
        willAnalyze: false,
        willComment: false
      }, { status: 503 });
    }

    throw error;
  }

  const slackGate = validateSlackSummaryForSideEffects(plannedSideEffects);
  if (slackGate) {
    await failGitHubWebhookDelivery({
      key: deliveryIdempotencyKey
    }, {
      code: slackGate.code,
      summary: slackGate.summary
    }).catch(() => undefined);

    return slackGate.response;
  }

  const sideEffectGateResponse = await requireDurableAuditForSideEffects(
    automation,
    context,
    tenantGrant.grant?.tenantId,
    plannedSideEffects
  );
  if (sideEffectGateResponse) {
    await failGitHubWebhookDelivery({
      key: deliveryIdempotencyKey
    }, {
      code: "github_app_durable_audit_required",
      summary: "Durable audit storage is required before GitHub App side effects."
    }).catch(() => undefined);

    return sideEffectGateResponse;
  }

  if (queueStatus.enabled) {
    try {
      const job = await enqueueAnalysisJob({
        tenantId: tenantGrant.grant?.tenantId,
        idempotencyKey: canonicalAnalysisKey,
        deliveryId: context.delivery,
        event: context.event,
        action: context.action,
        installationId: automation.installationId,
        repositoryId: automation.repositoryId,
        repositoryFullName: automation.repositoryFullName,
        pullRequestNumber: automation.pullRequestNumber,
        pullRequestUrl: automation.pullRequestUrl,
        headSha: automation.headSha,
        saveReport: plannedSideEffects.saveReport,
        comment: plannedSideEffects.comment,
        slackSummary: plannedSideEffects.slackSummary,
        hybridPlannerRequested: evaluateHybridPlannerGate({
          repositoryPrivate: automation.repositoryPrivate === true,
          grant: tenantGrant.grant,
          tenantAllowlist: readHybridPlannerTenantAllowlist(),
          env: {
            AGENTPROOF_HYBRID_PROOF_PILOT_ENABLED:
              process.env.AGENTPROOF_HYBRID_PROOF_PILOT_ENABLED
          }
        }).enabled,
        oncePerHead: true
      });

      const queued = job.status === "queued";
      await recordWebhookAuditEvent(queued ? "github_app_analysis_queued" : "github_app_duplicate_skipped", queued ? "completed" : "skipped", automation, context, {
        tenantId: tenantGrant.grant?.tenantId,
        statusCode: 202,
        code: queued
          ? job.durable ? "github_app_analysis_queued_durable" : "github_app_analysis_queued_memory"
          : "github_app_head_already_claimed"
      });

      if (queued || (context.action === "check_run_completed" && job.status === "processing")) {
        scheduleAnalysisJobWake(job.id, context.requestUrl);
      }

      return noStoreJson({
        ok: true,
        accepted: true,
        queued,
        dryRun: false,
        event: safeWebhookString(context.event),
        delivery: safeWebhookString(context.delivery),
        action: context.action,
        automationEnabled: true,
        willAnalyze: job.status !== "completed" && job.status !== "failed_terminal",
        willComment: job.status !== "completed" && job.status !== "failed_terminal" && plannedSideEffects.comment,
        analysis: {
          status: job.status,
          jobId: job.id,
          repository: automation.repositoryFullName,
          pullRequestNumber: automation.pullRequestNumber,
          headSha: automation.headSha,
          queue: {
            store: job.store,
            durable: job.durable
          }
        }
      }, { status: 202 });
    } catch (error) {
      const errorMessage = redactSecrets(error instanceof Error ? error.message : "Analysis job queue is unavailable.");
      await failGitHubWebhookDelivery({
        key: deliveryIdempotencyKey
      }, {
        code: "github_app_analysis_queue_unavailable",
        summary: errorMessage
      }).catch(() => undefined);
      await recordWebhookAuditEvent("github_app_analysis_queue_unavailable", "failed", automation, context, {
        tenantId: tenantGrant.grant?.tenantId,
        statusCode: 503,
        code: "github_app_analysis_queue_unavailable"
      });

      return noStoreJson({
        error: error instanceof AnalysisJobQueueError
          ? "Analysis job queue is unavailable."
          : "Analysis job queue could not accept the webhook.",
        code: "github_app_analysis_queue_unavailable",
        willAnalyze: false,
        willComment: false
      }, { status: 503 });
    }
  }

  try {
    const token = await createGitHubInstallationAccessToken(automation.installationId);
    const input = await buildGitHubPullRequestInput(automation.pullRequestUrl, token, "", undefined, {
      expectedHeadSha: automation.headSha
    });

    if (!input) {
      throw new Error("GitHub App PR analysis could not build a pull request input.");
    }
    if (input.repositoryPrivate === true && tenantGrant.grant?.privateAnalysisConsentVersion !== "2026-09-24.v1") {
      return noStoreJson({ ok: true, ignored: true, willAnalyze: false, willComment: false, code: "private-consent-required" });
    }

    const deterministicReport = generateVerificationReportV2FromInput(input);
    const navigationEnabled = process.env.AGENTPROOF_GENERAL_PR_OBSERVATION_MODE === "advisory" && deterministicReport.verificationContract.state === "absent";
    const navigationProvider = resolveNavigationProvider(process.env);
    const semanticResult = navigationEnabled ? {report:await enrichReviewNavigation(input,deterministicReport,{
      model:navigationProvider.model,
      ...((input.repositoryPrivate === false || (input.repositoryPrivate === true && tenantGrant.grant?.privateAnalysisConsentVersion === "2026-09-24.v1" && input.sourceProvenance?.origin === "github_snapshot" && (input.taskText.trim() === "" || input.taskSource === "issue"))) && navigationProvider.provider ? {
        provider:navigationProvider.provider,
        ...(input.repositoryPrivate === true && tenantGrant.grant?.tenantId && tenantGrant.grant?.repositoryId ? { authorizePrivate: () => isPrivateAnalysisGrantCurrent({ tenantId: tenantGrant.grant!.tenantId, repositoryFullName: automation.repositoryFullName, installationId: automation.installationId, repositoryId: tenantGrant.grant!.repositoryId! }) } : {}),
        readRepositoryPrivate:()=>readGitHubRepositoryPrivate(automation.repositoryFullName,token),
        readArtifacts:(paths,headSha)=>collectReviewArtifacts(automation.pullRequestUrl,token,paths,headSha),
        readCurrentInput:()=>buildGitHubPullRequestInput(automation.pullRequestUrl,token,"",undefined,{expectedHeadSha:input.sourceProvenance?.headSha,expectedBaseSha:input.sourceProvenance?.baseSha})
      }:{})
    })} : tenantGrant.enabled
      ? await enrichReportWithHybridPlanning(input, {
        readCurrentInput: () => buildGitHubPullRequestInput(
          automation.pullRequestUrl,
          token,
          "",
          undefined,
          { expectedHeadSha: automation.headSha }
        ),
        readGate: process.env.OPENAI_API_KEY
          ? createHybridPlannerGateReader({
            env: process.env,
            readRepositoryPrivate: () => readGitHubRepositoryPrivate(
              automation.repositoryFullName,
              token
            ),
            readGrant: async () => {
              try {
                const decision = await authorizeTenantRepositoryGrantAsync({
                  installationId: automation.installationId,
                  repositoryId: automation.repositoryId,
                  repositoryFullName: automation.repositoryFullName
                });
                return !decision.reason && decision.grant?.privateAnalysisConsentVersion === "2026-09-24.v1" ? decision.grant : undefined;
              } catch {
                return undefined;
              }
            }
          })
          : async () => ({ enabled: false as const, reason: "pilot-disabled" as const }),
        transport: {
          submit: (request) => submitHybridPlannerWithOpenAI(request, {
            apiKey: process.env.OPENAI_API_KEY ?? ""
          }),
          retrieve: async () => {
            throw new Error("Synchronous hybrid planning cannot retrieve a background response.");
          }
        },
        ...(tenantGrant.grant?.hybridPlannerConsentVersion === "2026-08-12.v1"
          ? {
            telemetry: (value: Parameters<typeof recordHybridPlannerTelemetry>[0]) =>
              recordHybridPlannerTelemetry(value).then(() => undefined).catch(() => undefined)
          }
          : {})
      })
      : await enrichReportWithOpenAISemantics(input, deterministicReport, {
        mode: automation.repositoryPrivate === false ? "enhanced" : "essential"
      });
    const runtimeReport = resolveRuntimeReportValidation({
      boundary: "generated_private_full",
      input,
      report: semanticResult.report,
      requireV2: true
    });

    if (!runtimeReport.valid) {
      throw new Error(`Generated report failed runtime validation: ${runtimeReport.errors.join("; ")}`);
    }
    assertPaidAnalysisAllowed();
    let report = runtimeReport.report;

    const finalAnchor = await fetchGitHubPullRequestAnchor(automation.pullRequestUrl, token);
    if (
      !finalAnchor ||
      finalAnchor.headSha !== automation.headSha ||
      finalAnchor.headSha !== input.sourceProvenance?.headSha ||
      finalAnchor.baseSha !== input.sourceProvenance?.baseSha
    ) {
      throw new Error("GitHub pull request head or base changed during evidence collection; DiffEvidence did not save or publish a report.");
    }

    const publicationSuppressed = "publicationSuppressed" in semanticResult &&
      semanticResult.publicationSuppressed === true;
    const currentGrantAllows = async (setting: "saveReportsEnabled" | "commentEnabled" | "slackNotificationsEnabled") => {
      if (!tenantGrant.enabled) return automation.repositoryPrivate !== true && input.repositoryPrivate !== true;
      try {
        const current = await authorizeTenantRepositoryGrantAsync({
          installationId: automation.installationId,
          repositoryId: automation.repositoryId,
          repositoryFullName: automation.repositoryFullName
        });
        const grant = current.grant;
        return !current.reason && grant?.tenantId === tenantGrant.grant?.tenantId &&
          grant?.installationId === automation.installationId && grant?.repositoryId === tenantGrant.grant?.repositoryId &&
          (input.repositoryPrivate !== true || grant?.privateAnalysisConsentVersion === "2026-09-24.v1") &&
          grant?.[setting] === true;
      } catch { return false; }
    };
    const canSaveReport = !publicationSuppressed && plannedSideEffects.saveReport && await currentGrantAllows("saveReportsEnabled");
    let saved: Awaited<ReturnType<typeof createAutomationSavedReport>> | undefined;
    if (canSaveReport) {
      report = requirePublishableGeneratedReport(input, report);
      saved = await createAutomationSavedReport(report, {
        requestUrl: context.requestUrl,
        validationInput: input,
        ...(tenantGrant.grant?.tenantId ? {
          tenantId: tenantGrant.grant.tenantId,
          installationId: automation.installationId,
          repositoryId: automation.repositoryId,
          pullRequestNumber: automation.pullRequestNumber,
          headSha: automation.headSha
        } : {})
      });
    }
    let comment: Awaited<ReturnType<typeof postGitHubAppMarkerComment>> | undefined;
    if (!publicationSuppressed && plannedSideEffects.comment && await currentGrantAllows("commentEnabled")) {
      report = requirePublishableGeneratedReport(input, report);
      comment = await postGitHubAppMarkerComment(automation, token, report);
    }
    let slack: Awaited<ReturnType<typeof sendSlackReportSummary>> | undefined;
    if (!publicationSuppressed && plannedSideEffects.slackSummary && await currentGrantAllows("slackNotificationsEnabled")) {
      report = requirePublishableGeneratedReport(input, report);
      slack = await sendSlackReportSummary(report);
    }
    const analysis = {
      status: "completed",
      repository: automation.repositoryFullName,
      pullRequestNumber: automation.pullRequestNumber,
      headSha: automation.headSha,
      priority: report.summary.priority,
      evidenceCoverage: report.summary.evidenceCoverage,
      savedReport: saved,
      comment,
      slack
    };

    await completeGitHubWebhookDelivery({ key: deliveryIdempotencyKey }, {
      status: "completed",
      repository: analysis.repository,
      pullRequestNumber: analysis.pullRequestNumber,
      headSha: analysis.headSha,
      priority: analysis.priority,
      evidenceCoverage: analysis.evidenceCoverage,
      savedReport: saved ? {
        privacy: saved.privacy,
        durability: saved.durability
      } : undefined,
      comment: comment ? {
        action: comment.action
      } : undefined,
      slack: slack ? {
        action: slack.action,
        privacy: slack.privacy
      } : undefined
    }).catch(() => undefined);

    await recordWebhookAuditEvent("github_app_analysis_completed", "completed", automation, context, {
      tenantId: tenantGrant.grant?.tenantId,
      statusCode: 200,
      priority: report.summary.priority,
      evidenceCoverage: report.summary.evidenceCoverage,
      savedReport: saved ? {
        privacy: saved.privacy,
        durability: saved.durability
      } : undefined,
      comment: comment ? {
        action: comment.action
      } : undefined,
      slack: slack ? {
        action: slack.action,
        privacy: slack.privacy
      } : undefined
    });

    return noStoreJson({
      ok: true,
      accepted: true,
      dryRun: false,
      event: safeWebhookString(context.event),
      delivery: safeWebhookString(context.delivery),
      action: context.action,
      automationEnabled: true,
      willAnalyze: true,
      willComment: Boolean(comment),
      analysis
    });
  } catch (error) {
    const errorMessage = redactSecrets(error instanceof Error ? error.message : "GitHub App automation failed.");
    const status = error instanceof SavedReportStoreError || error instanceof SlackNotificationError ? 503 : 502;
    await failGitHubWebhookDelivery({
      key: deliveryIdempotencyKey
    }, {
      code: error instanceof SavedReportStoreError
        ? "saved_report_store_error"
        : error instanceof SlackNotificationError
          ? error.code
          : "github_app_automation_failed",
      summary: errorMessage
    }).catch(() => undefined);
    await recordWebhookAuditEvent("github_app_analysis_failed", "failed", automation, context, {
      tenantId: tenantGrant.grant?.tenantId,
      statusCode: status,
      code: error instanceof SavedReportStoreError
        ? "saved_report_store_error"
        : error instanceof SlackNotificationError
          ? error.code
          : "github_app_automation_failed"
    });

    return noStoreJson({
      error: errorMessage,
      code: "github_app_automation_failed"
    }, { status });
  }
}

function requirePublishableGeneratedReport(
  input: PullRequestInput,
  report: VerificationReport
): VerificationReport {
  const validation = resolveRuntimeReportValidation({
    boundary: "generated_private_full",
    input,
    report,
    requireV2: true
  });
  if (!validation.valid) {
    throw new Error(`Generated report failed publication validation: ${validation.errors.join("; ")}`);
  }
  return validation.report;
}

async function recordWebhookAuditEvent(
  action: AuditEventAction,
  result: AuditEventResult,
  automation: NonNullable<ReturnType<typeof parsePullRequestAutomationPayload>>,
  context: {
    delivery: string;
    action: string | undefined;
  },
  options: {
    tenantId?: string;
    statusCode?: number;
    code?: string;
    priority?: string;
    evidenceCoverage?: number;
    savedReport?: {
      privacy?: string;
      durability?: string;
    };
    comment?: {
      action?: string;
    };
    slack?: {
      action?: string;
      privacy?: string;
    };
  } = {}
) {
  await recordAuditEvent({
    action,
    result,
    actor: "github_app",
    tenantId: options.tenantId,
    repositoryFullName: automation.repositoryFullName,
    installationId: automation.installationId,
    pullRequestNumber: automation.pullRequestNumber,
    headSha: automation.headSha,
    githubDeliveryId: context.delivery,
    webhookAction: context.action,
    statusCode: options.statusCode,
    code: options.code,
    priority: options.priority,
    evidenceCoverage: options.evidenceCoverage,
    savedReport: options.savedReport,
    comment: options.comment,
    slack: options.slack
  }).catch(() => undefined);
}

function validateSlackSummaryForSideEffects(sideEffects: {
  slackSummary?: boolean;
}): { response: Response; code: SlackNotificationError["code"]; summary: string } | null {
  if (!sideEffects.slackSummary) return null;

  try {
    assertSlackReportNotificationConfigured();
    return null;
  } catch (error) {
    if (error instanceof SlackNotificationError) {
      return {
        response: noStoreJson({
          error: redactSecrets(error.message),
          code: error.code,
          willAnalyze: false,
          willComment: false
        }, { status: 503 }),
        code: error.code,
        summary: error.message
      };
    }

    throw error;
  }
}

async function requireDurableAuditForSideEffects(
  automation: NonNullable<ReturnType<typeof parsePullRequestAutomationPayload>>,
  context: {
    delivery: string;
    action: string | undefined;
  },
  tenantId: string | undefined,
  sideEffects: {
    saveReport: boolean;
    comment: boolean;
    slackSummary?: boolean;
  }
): Promise<Response | null> {
  if (!requiresDurableAuditForSideEffects() || !hasPlannedSideEffects(sideEffects)) {
    return null;
  }

  const status = getAuditLogStoreStatus();
  if (!status.durable) {
    return durableAuditRequiredResponse();
  }

  try {
    await recordAuditEvent({
      action: "github_app_side_effects_ready",
      result: "completed",
      actor: "github_app",
      tenantId,
      repositoryFullName: automation.repositoryFullName,
      installationId: automation.installationId,
      pullRequestNumber: automation.pullRequestNumber,
      headSha: automation.headSha,
      githubDeliveryId: context.delivery,
      webhookAction: context.action,
      statusCode: 200,
      code: sideEffectAuditCode(sideEffects),
      savedReport: sideEffects.saveReport ? {
        privacy: "summary-only"
      } : undefined,
      comment: sideEffects.comment ? {
        action: "planned"
      } : undefined,
      slack: sideEffects.slackSummary ? {
        action: "planned",
        privacy: "summary-only"
      } : undefined
    });
  } catch {
    return durableAuditRequiredResponse();
  }

  return null;
}

function requiresDurableAuditForSideEffects(): boolean {
  return /^(1|true|yes)$/i.test(process.env.AGENTPROOF_REQUIRE_DURABLE_AUDIT_FOR_SIDE_EFFECTS ?? "");
}

function durableAuditRequiredResponse(): Response {
  return noStoreJson({
    error: "Durable audit storage is required before GitHub App side effects.",
    code: "github_app_durable_audit_required",
    willAnalyze: false,
    willComment: false
  }, { status: 503 });
}

function hasPlannedSideEffects(sideEffects: { saveReport: boolean; comment: boolean; slackSummary?: boolean }): boolean {
  return sideEffects.saveReport || sideEffects.comment || sideEffects.slackSummary === true;
}

function sideEffectAuditCode(sideEffects: { saveReport: boolean; comment: boolean; slackSummary?: boolean }): string {
  const plannedCount = [sideEffects.saveReport, sideEffects.comment, sideEffects.slackSummary === true]
    .filter(Boolean).length;
  if (plannedCount > 1) return "github_app_side_effects_ready";
  if (sideEffects.saveReport) return "github_app_saved_report_ready";
  if (sideEffects.slackSummary) return "github_app_slack_summary_ready";
  return "github_app_comment_ready";
}

async function recordInstallationLifecycleAuditEvent(
  action: AuditEventAction,
  result: AuditEventResult,
  lifecycle: NonNullable<ReturnType<typeof parseInstallationLifecyclePayload>>,
  context: {
    delivery: string;
    action: string | undefined;
  },
  options: {
    tenantId?: string;
    statusCode?: number;
    code?: string;
  } = {}
) {
  await recordAuditEvent({
    action,
    result,
    actor: "github_app",
    tenantId: options.tenantId,
    installationId: lifecycle.installationId,
    githubDeliveryId: context.delivery,
    webhookAction: context.action,
    statusCode: options.statusCode,
    code: options.code
  }).catch(() => undefined);
}

function buildWebhookDryRunSummary(payload: Record<string, unknown>) {
  const repository = getNestedRecord(payload, "repository");
  const pullRequest = getNestedRecord(payload, "pull_request");
  const checkRun = getNestedRecord(payload, "check_run");
  const statusContext = safeWebhookString(typeof payload.context === "string" ? payload.context : undefined);

  return {
    repository: getString(repository, "full_name"),
    pullRequestNumber: getNumber(pullRequest, "number"),
    pullRequestUrl: getString(pullRequest, "html_url"),
    checkRunName: getString(checkRun, "name"),
    statusContext
  };
}

function isInstallationLifecycleEvent(event: string): boolean {
  return event === "installation" || event === "installation_repositories";
}

function parseInstallationLifecyclePayload(
  payload: Record<string, unknown>,
  event: string,
  action: string | undefined
) {
  const installation = getNestedRecord(payload, "installation");
  const installationId = getNumber(installation, "id");
  if (!installationId) return null;

  if (event === "installation") {
    const shouldDisable = action === "deleted" || action === "suspend" || action === "suspended";
    const account = getNestedRecord(installation ?? {}, "account");

    return {
      installationId,
      shouldDisable,
      installationStatus: action === "deleted"
        ? "deleted" as const
        : shouldDisable
          ? "suspended" as const
          : undefined,
      accountId: getNumber(account, "id"),
      accountLogin: getString(account, "login"),
      accountType: getString(account, "type"),
      auditAction: "github_app_installation_disabled" as const,
      code: shouldDisable ? "github_app_installation_disabled" : "github_app_installation_no_change"
    };
  }

  if (event === "installation_repositories") {
    const repositoryIds = getRepositoryIds(payload.repositories_removed);
    const shouldDisable = action === "removed" && repositoryIds.length > 0;

    return {
      installationId,
      repositoryIds,
      shouldDisable,
      installationStatus: undefined,
      accountId: undefined,
      accountLogin: undefined,
      accountType: undefined,
      auditAction: "github_app_repository_access_removed" as const,
      code: shouldDisable ? "github_app_repository_access_removed" : "github_app_repository_access_no_change"
    };
  }

  return null;
}

function getRepositoryIds(value: unknown): number[] {
  if (!Array.isArray(value)) return [];

  const ids = value
    .map((item) => getNumber(item && typeof item === "object" && !Array.isArray(item)
      ? item as Record<string, unknown>
      : undefined, "id"))
    .filter((id): id is number => Boolean(id));

  return Array.from(new Set(ids)).slice(0, 500);
}

function uniqueTenantId(grants: Array<{ tenantId?: string }>): string | undefined {
  const tenants = new Set(grants.map((grant) => grant.tenantId).filter((tenantId): tenantId is string => Boolean(tenantId)));

  return tenants.size === 1 ? Array.from(tenants)[0] : undefined;
}

function getNestedRecord(parent: Record<string, unknown>, key: string): Record<string, unknown> | undefined {
  const value = parent[key];

  return value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : undefined;
}

function getString(record: Record<string, unknown> | undefined, key: string): string | undefined {
  const value = record?.[key];

  return safeWebhookString(typeof value === "string" ? value : undefined);
}

function getNumber(record: Record<string, unknown> | undefined, key: string): number | undefined {
  const value = record?.[key];

  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

function getGitHubAppSmokeControls(payload: Record<string, unknown>) {
  const smoke = getNestedRecord(payload, "agentproofSmoke");
  const enabled = smoke?.mode === "live-analysis";

  return {
    suppressComment: enabled && smoke.suppressComment === true,
    suppressSavedReport: enabled && smoke.suppressSavedReport === true
  };
}

function parsePullRequestAutomationPayload(payload: Record<string, unknown>) {
  const repository = getNestedRecord(payload, "repository");
  const pullRequest = getNestedRecord(payload, "pull_request");
  const installation = getNestedRecord(payload, "installation");
  const repositoryFullName = getString(repository, "full_name");
  const repositoryId = getNumber(repository, "id");
  const repositoryPrivate = typeof repository?.private === "boolean" ? repository.private : undefined;
  const pullRequestNumber = getNumber(pullRequest, "number");
  const pullRequestUrl = getString(pullRequest, "html_url");
  const head = getNestedRecord(pullRequest ?? {}, "head");
  const headSha = getString(head, "sha");
  const installationId = getNumber(installation, "id");

  if (!repositoryFullName || !pullRequestNumber || !pullRequestUrl || !headSha || !isGitHubSha(headSha) || !installationId) {
    return null;
  }

  const parsedPrUrl = parseGitHubPullRequestUrl(pullRequestUrl);
  if (
    !parsedPrUrl ||
    parsedPrUrl.fullName.toLowerCase() !== repositoryFullName.toLowerCase() ||
    parsedPrUrl.number !== pullRequestNumber
  ) {
    return null;
  }

  return {
    repositoryFullName,
    repositoryId,
    repositoryPrivate,
    pullRequestNumber,
    pullRequestUrl,
    headSha,
    installationId
  };
}

function pullRequestPayloadFromCompletedCheckRun(payload: Record<string, unknown>) {
  const repository = getNestedRecord(payload, "repository");
  const installation = getNestedRecord(payload, "installation");
  const checkRun = getNestedRecord(payload, "check_run");
  const checkRunId = getNumber(checkRun, "id");
  const headSha = getString(checkRun, "head_sha");
  const repositoryFullName = getString(repository, "full_name");
  const installationId = getNumber(installation, "id");
  const pullRequests = Array.isArray(checkRun?.pull_requests)
    ? checkRun.pull_requests.filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object" && !Array.isArray(item)))
    : [];
  const pullRequestNumber = pullRequests.length === 1 ? getNumber(pullRequests[0], "number") : undefined;

  if (!checkRunId || !headSha || !isGitHubSha(headSha) || !repositoryFullName || !installationId || !pullRequestNumber) return null;

  return {
    checkRunId,
    payload: {
      action: "check_run_completed",
      repository,
      installation,
      pull_request: {
        number: pullRequestNumber,
        html_url: `https://github.com/${repositoryFullName}/pull/${pullRequestNumber}`,
        head: { sha: headSha }
      }
    } satisfies Record<string, unknown>
  };
}

function parseGitHubPullRequestUrl(value: string) {
  try {
    const url = new URL(value);
    const [, owner, repo, pull, number] = url.pathname.split("/");
    const prNumber = Number(number);

    if (url.hostname !== "github.com" || !owner || !repo || pull !== "pull" || !Number.isInteger(prNumber) || prNumber <= 0) {
      return null;
    }

    return {
      fullName: `${owner}/${repo}`,
      number: prNumber
    };
  } catch {
    return null;
  }
}

function isGitHubSha(value: string): boolean {
  return /^[a-f0-9]{6,64}$/i.test(value);
}

function safeWebhookString(value: string | undefined): string | undefined {
  return value ? redactSecrets(value).slice(0, 500) : undefined;
}
