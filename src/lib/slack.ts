import { sanitizeReportForShare } from "./report-share";
import { presentGeneralPrAssessmentSummary } from "./general-pr-assessment-presentation";
import type { AnalysisQueueAlert } from "./analysis-job-alerts";
import type { AnalysisJobQueueSummary } from "./analysis-jobs";
import type { VerificationReport } from "./types";
import { deriveRequirementPresentationV2, isVerificationReportV2 } from "./requirement-presentation-v2";

export interface SlackWebhookPayload {
  text: string;
  blocks: Array<Record<string, unknown>>;
}

export interface SlackReportNotificationResult {
  action: "sent";
  privacy: "summary-only";
}

export class SlackNotificationError extends Error {
  constructor(
    public readonly code: "slack_summary_not_configured" | "slack_summary_webhook_invalid" | "slack_summary_webhook_failed",
    message: string,
    public readonly status?: number
  ) {
    super(message);
    this.name = "SlackNotificationError";
  }
}

export const SLACK_NOTIFICATION_TIMEOUT_MS = 5000;

export function reportToSlackPayload(report: VerificationReport, reportUrl?: string): SlackWebhookPayload {
  const safeReport = sanitizeReportForShare(report);
  const v2Report = isVerificationReportV2(safeReport) ? safeReport : undefined;
  const ordinaryPrAssessment = v2Report?.generalPrAssessmentSummary
    ? presentGeneralPrAssessmentSummary(v2Report.generalPrAssessmentSummary)
    : undefined;
  const outcomeLines = v2Report
    ? v2Report.requirements.slice(0, 3).flatMap((requirement) => {
      const presentation = deriveRequirementPresentationV2(v2Report, requirement.requirementId);
      return [
        `- ${presentation.outcomeLabel}`,
        `  Observed evidence: ${presentation.observationLabel}`,
        ...(presentation.evidenceVisibility === "omitted_for_summary"
          ? [`  ${presentation.evidenceVisibilityLabel}`]
          : [])
      ];
    }).join("\n")
    : "";
  const topRisks = safeReport.summary.topRisks.slice(0, 3).map((risk) => `- ${risk}`).join("\n");
  const priorities = safeReport.reviewPriority
    .slice(0, 3)
    .map((item) => `- ${item.priority.toUpperCase()}: ${item.path}`)
    .join("\n");

  return {
    text: `DiffEvidence ${safeReport.summary.priority.toUpperCase()}: ${neutralizeSlackMentions(safeReport.summary.oneLine)}`,
    blocks: [
      {
        type: "header",
        text: {
          type: "plain_text",
          text: truncateSlackText(`DiffEvidence ${safeReport.summary.priority.toUpperCase()} evidence check`, 150)
        }
      },
      {
        type: "section",
        text: {
          type: "plain_text",
          text: truncateSlackText(neutralizeSlackMentions(safeReport.summary.oneLine), 3000)
        }
      },
      ...(outcomeLines ? [{
        type: "section",
        text: {
          type: "plain_text",
          text: truncateSlackText(`Requirement outcomes\n${outcomeLines}`, 3000)
        }
      }] : []),
      ...(ordinaryPrAssessment ? [{
        type: "section",
        text: {
          type: "plain_text",
          text: truncateSlackText([
            ordinaryPrAssessment.heading,
            `Result: ${ordinaryPrAssessment.conclusionLabel}`,
            `Source: ${ordinaryPrAssessment.sourceLabel}`,
            ordinaryPrAssessment.countsLabel,
            ...ordinaryPrAssessment.reasonLabels
          ].join("\n"), 3000)
        }
      }] : []),
      {
        type: "section",
        fields: [
          { type: "plain_text", text: `Coverage: ${safeReport.summary.evidenceCoverage}%` },
          { type: "plain_text", text: `Confidence: ${Math.round(safeReport.summary.confidence * 100)}%` },
          { type: "plain_text", text: safeReport.testing.ciStatus === "unknown" ? "Test/build: No result collected" : `Test/build: ${safeReport.testing.ciStatus}` },
          { type: "plain_text", text: `Missing tests: ${safeReport.testing.missingTests.length}` }
        ]
      },
      ...(safeReport.planner ? [{
        type: "context",
        elements: [{ type: "plain_text", text: "Enhanced planning policy" }]
      }] : []),
      {
        type: "section",
        text: {
          type: "plain_text",
          text: truncateSlackText(`Top risks\n${topRisks || "- No major risks detected."}`, 3000)
        }
      },
      {
        type: "section",
        text: {
          type: "plain_text",
          text: truncateSlackText(`Review priority\n${priorities || "- No priority files detected."}`, 3000)
        }
      },
      ...(reportUrl
        ? [
            {
              type: "section",
              text: {
                type: "mrkdwn",
                text: `<${escapeSlackLinkUrl(reportUrl)}|Open summary report>`
              }
            }
          ]
        : []),
      {
        type: "context",
        elements: [
          {
            type: "plain_text",
            text: "Summary-only notification. Raw evidence, logs, claims, and re-prompt text are omitted."
          }
        ]
      }
    ]
  };
}

export function analysisQueueAlertsToSlackPayload(input: {
  summary: AnalysisJobQueueSummary;
  alerts: AnalysisQueueAlert[];
}): SlackWebhookPayload {
  const warnings = input.alerts.filter((alert) => alert.severity === "warning").length;
  const infos = input.alerts.filter((alert) => alert.severity === "info").length;
  const severity = warnings > 0 ? "WARNING" : "INFO";
  const alertLines = input.alerts
    .slice(0, 8)
    .map((alert) => `- ${alert.severity.toUpperCase()}: ${alert.code} (${alert.metric} ${alert.count}/${alert.threshold})`)
    .join("\n");

  return {
    text: `DiffEvidence analysis queue ${severity}: ${warnings} warning, ${infos} info alert(s)`,
    blocks: [
      {
        type: "header",
        text: {
          type: "plain_text",
          text: truncateSlackText(`DiffEvidence analysis queue ${severity}`, 150)
        }
      },
      {
        type: "section",
        fields: [
          { type: "plain_text", text: `Warnings: ${warnings}` },
          { type: "plain_text", text: `Info: ${infos}` },
          { type: "plain_text", text: `Failed terminal: ${input.summary.counts.failed_terminal}` },
          { type: "plain_text", text: `Stale processing: ${input.summary.staleProcessing}` },
          { type: "plain_text", text: `Due now: ${input.summary.due}` },
          { type: "plain_text", text: `Delayed retry: ${input.summary.delayedRetry}` },
          { type: "plain_text", text: `Sampled rows: ${input.summary.sampled}` },
          { type: "plain_text", text: `Truncated: ${input.summary.truncated ? "yes" : "no"}` }
        ]
      },
      {
        type: "section",
        text: {
          type: "plain_text",
          text: truncateSlackText(`Alerts\n${alertLines || "- No queue alerts selected for delivery."}`, 3000)
        }
      },
      {
        type: "context",
        elements: [
          {
            type: "plain_text",
            text: "Summary-only ops alert. Repository, PR, tenant, raw evidence, logs, reports, tokens, and re-prompt text are omitted."
          }
        ]
      }
    ]
  };
}

export function isAllowedSlackWebhookUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.hostname === "hooks.slack.com";
  } catch {
    return false;
  }
}

export function assertSlackReportNotificationConfigured(env = process.env): string {
  const webhookUrl = env.SLACK_WEBHOOK_URL?.trim();
  if (!webhookUrl) {
    throw new SlackNotificationError(
      "slack_summary_not_configured",
      "Slack summary notifications are not configured."
    );
  }

  if (!isAllowedSlackWebhookUrl(webhookUrl)) {
    throw new SlackNotificationError(
      "slack_summary_webhook_invalid",
      "Slack summary webhook URL is invalid."
    );
  }

  return webhookUrl;
}

export async function sendSlackReportSummary(
  report: VerificationReport,
  options: { reportUrl?: string } = {},
  env = process.env
): Promise<SlackReportNotificationResult> {
  const webhookUrl = assertSlackReportNotificationConfigured(env);
  const response = await fetch(webhookUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(reportToSlackPayload(report, options.reportUrl)),
    signal: AbortSignal.timeout(SLACK_NOTIFICATION_TIMEOUT_MS)
  });

  if (!response.ok) {
    throw new SlackNotificationError(
      "slack_summary_webhook_failed",
      `Slack webhook returned HTTP ${response.status}.`,
      response.status
    );
  }

  return {
    action: "sent",
    privacy: "summary-only"
  };
}

export function neutralizeSlackMentions(value: string): string {
  return value
    .replace(/@(channel|here|everyone)\b/gi, "@\u200B$1")
    .replace(/<!?(channel|here|everyone)[^>]*>/gi, "@\u200B$1")
    .replace(/@(?=[a-z0-9][a-z0-9._-]{0,80}\b)/gi, "@\u200B");
}

function truncateSlackText(value: string, maxLength: number): string {
  if (value.length <= maxLength) return value;
  return `${value.slice(0, Math.max(0, maxLength - 1))}…`;
}

function escapeSlackLinkUrl(value: string): string {
  return value.replace(/[|>\n\r]/g, encodeURIComponent);
}
