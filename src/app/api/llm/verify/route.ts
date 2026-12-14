import { PaidBudgetError, withPaidAnalysis } from "@/lib/paid-budget";
import { constantTimeEquals } from "@/lib/ops-auth";
import { noStoreJson, parseJsonSafely, utf8ByteLength } from "@/lib/http";
import { validateRuntimeReportBoundary } from "@/lib/report-runtime-validation";
import { verifyReportWithOpenAI } from "@/lib/openai-verifier";
import { redactSecrets } from "@/lib/redact";
import { readUsageQuotaPlanCapabilities } from "@/lib/usage-quota";
import type { PullRequestInput, VerificationReport } from "@/lib/types";

const MAX_LLM_REQUEST_BYTES = 220_000;

interface LlmVerifyRequest {
  input?: PullRequestInput;
  report?: VerificationReport;
}

export async function POST(request: Request) {
  const apiKey = process.env.OPENAI_API_KEY;
  const llmToken = process.env.AGENTPROOF_LLM_TOKEN;

  if (!apiKey || !llmToken) {
    return noStoreJson(
      {
        error: "LLM verifier is not configured.",
        requiredEnv: ["OPENAI_API_KEY", "AGENTPROOF_LLM_TOKEN"],
        fallback: "Use the deterministic verifier report."
      },
      { status: 501 }
    );
  }

  if (!constantTimeEquals(request.headers.get("x-agentproof-llm-token"), llmToken)) {
    return noStoreJson({ error: "Invalid LLM verifier token." }, { status: 401 });
  }

  const planGate = requireStructuredVerifierPlan(request);
  if (planGate) return planGate;

  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (Number.isFinite(contentLength) && contentLength > MAX_LLM_REQUEST_BYTES) {
    return noStoreJson({ error: "LLM verifier payload is too large." }, { status: 413 });
  }

  const bodyText = await request.text();
  if (utf8ByteLength(bodyText) > MAX_LLM_REQUEST_BYTES) {
    return noStoreJson({ error: "LLM verifier payload is too large." }, { status: 413 });
  }

  const body = parseJsonSafely<LlmVerifyRequest>(bodyText);
  if (!body?.input || !body.report) {
    return noStoreJson({ error: "input and report are required." }, { status: 400 });
  }

  const validation = validateRuntimeReportBoundary({
    boundary: "inbound_untrusted_full",
    report: body.report
  });
  if (!validation.valid) {
    return noStoreJson({ error: "Report failed validation.", details: validation.errors.map(redactSecrets) }, { status: 422 });
  }

  try {
    const report = await withPaidAnalysis(`operator:${request.headers.get("x-agentproof-analysis-key") ?? bodyText}`, () => verifyReportWithOpenAI(body.input!, body.report!, {
      apiKey,
      model: process.env.OPENAI_MODEL
    }));

    return noStoreJson({ report, source: "openai" });
  } catch (error) {
    if (error instanceof PaidBudgetError) return noStoreJson({error:error.message,code:error.code},{status:503});
    return noStoreJson(
      {
        report: redactReportStrings(body.report),
        source: "deterministic-fallback",
        warning: redactSecrets(error instanceof Error ? error.message : "LLM verifier failed."),
        fallback: "OpenAI output was not trusted; deterministic verifier report returned."
      }
    );
  }
}

function requireStructuredVerifierPlan(request: Request): Response | null {
  const url = new URL(request.url);
  const tenantId = request.headers.get("x-agentproof-tenant-id") ?? url.searchParams.get("tenantId");
  const plan = readUsageQuotaPlanCapabilities({ tenantId });

  if (!plan.enforced) return null;

  if (!plan.configured) {
    const missingTenant = plan.reason === "quota-tenant-missing";

    return noStoreJson({
      error: missingTenant
        ? "LLM verifier requires tenant plan context."
        : "LLM verifier tenant plan is unavailable.",
      code: missingTenant
        ? "llm_verifier_tenant_required"
        : "llm_verifier_plan_unavailable",
      fallback: "Use the deterministic verifier report."
    }, { status: missingTenant ? 403 : 503 });
  }

  if (plan.structuredLlmVerifierEnabled !== true) {
    return noStoreJson({
      error: "LLM verifier is not enabled for this tenant plan.",
      code: "llm_verifier_plan_disabled",
      fallback: "Use the deterministic verifier report."
    }, { status: 403 });
  }

  return null;
}

function redactReportStrings<T>(value: T): T {
  if (typeof value === "string") {
    return redactSecrets(value) as T;
  }

  if (Array.isArray(value)) {
    return value.map((item) => redactReportStrings(item)) as T;
  }

  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([key, nestedValue]) => [key, redactReportStrings(nestedValue)])
    ) as T;
  }

  return value;
}
