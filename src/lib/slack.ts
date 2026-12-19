import { sanitizeReportForShare } from "./report-share";
import { presentGeneralPrAssessmentSummary } from "./general-pr-assessment-presentation";
import type { AnalysisQueueAlert } from "./analysis-job-alerts";
import type { AnalysisJobQueueSummary } from "./analysis-jobs";
import type { VerificationReport } from "./types";
import { deriveRequirementPresentationV2, isVerificationReportV2 } from "./requirement-presentation-v2";
import { reportDisplayLanguage } from "./report-display-language";
import { exportText } from "./report-export-copy";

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
  // The message reads in the report's own language (decided before the share projection drops fields).
  const L = exportText(reportDisplayLanguage(report));
  const safeReport = sanitizeReportForShare(report);
  const v2Report = isVerificationReportV2(safeReport) ? safeReport : undefined;
  const ordinaryPrAssessment = v2Report?.generalPrAssessmentSummary
    ? presentGeneralPrAssessmentSummary(v2Report.generalPrAssessmentSummary, L.language)
    : undefined;
  const outcomeLines = v2Report
    ? v2Report.requirements.slice(0, 3).flatMap((requirement) => {
      const presentation = deriveRequirementPresentationV2(v2Report, requirement.requirementId, L.language);
      return [
        `- ${presentation.outcomeLabel}`,
        `  ${L.copy("field.observedEvidence")}: ${presentation.observationLabel}`,
        ...(presentation.evidenceVisibility === "omitted_for_summary"
          ? [`  ${presentation.evidenceVisibilityLabel}`]
          : [])
      ];
    }).join("\n")
    : "";
  const topRisks = safeReport.summary.topRisks.slice(0, 3).map((risk) => `- ${L.text(risk)}`).join("\n");
  const priority = (value: string) => L.value("priority", value, value.toUpperCase());
  const priorities = safeReport.reviewPriority
    .slice(0, 3)
    .map((item) => `- ${priority(item.priority)}: ${item.path}`)
    .join("\n");
  const oneLine = L.text(safeReport.summary.oneLine);
  const blocks: Array<Record<string, unknown>> = [
      {
        type: "header",
        text: {
          type: "plain_text",
          text: truncateSlackText(`DiffEvidence ${priority(safeReport.summary.priority)} ${L.copy("line.evidenceCheck")}`, 150)
        }
      },
      {
        type: "section",
        text: {
          type: "plain_text",
          text: truncateSlackText(neutralizeSlackMentions(oneLine), 3000)
        }
      },
      ...(outcomeLines ? [{
        type: "section",
        text: {
          type: "plain_text",
          text: truncateSlackText(`${L.copy("field.requirementOutcomes")}\n${outcomeLines}`, 3000)
        }
      }] : []),
      ...(ordinaryPrAssessment ? [{
        type: "section",
        text: {
          type: "plain_text",
          text: truncateSlackText([
            ordinaryPrAssessment.heading,
            `${L.copy("field.result")}: ${ordinaryPrAssessment.conclusionLabel}`,
            `${L.copy("field.source")}: ${ordinaryPrAssessment.sourceLabel}`,
            ordinaryPrAssessment.countsLabel,
            ...ordinaryPrAssessment.reasonLabels
          ].join("\n"), 3000)
        }
      }] : []),
      {
        type: "section",
        fields: [
          { type: "plain_text", text: `${L.copy("field.coverage")}: ${safeReport.summary.evidenceCoverage}%` },
          { type: "plain_text", text: `${L.copy("field.confidence")}: ${Math.round(safeReport.summary.confidence * 100)}%` },
          { type: "plain_text", text: safeReport.testing.ciStatus === "unknown" ? `${L.copy("field.testBuildLower")}: ${L.copy("empty.noTestBuildResult")}` : `${L.copy("field.testBuildLower")}: ${L.status(safeReport.testing.ciStatus)}` },
          { type: "plain_text", text: `${L.copy("field.missingTests")}: ${safeReport.testing.missingTests.length}` }
        ]
      },
      ...(safeReport.planner ? [{
        type: "context",
        elements: [{ type: "plain_text", text: L.copy("policy.enhancedPlanning") }]
      }] : []),
      {
        type: "section",
        text: {
          type: "plain_text",
          text: truncateSlackText(`${L.copy("field.topRisks")}\n${topRisks || `- ${L.copy("empty.noRisks")}`}`, 3000)
        }
      },
      {
        type: "section",
        text: {
          type: "plain_text",
          text: truncateSlackText(`${L.copy("field.reviewPriority")}\n${priorities || `- ${L.copy("empty.noPriority")}`}`, 3000)
        }
      },
      ...(reportUrl
        ? [
            {
              type: "section",
              text: {
                type: "mrkdwn",
                text: `<${escapeSlackLinkUrl(reportUrl)}|${L.copy("link.openSummaryReport")}>`
              }
            }
          ]
        : []),
      {
        type: "context",
        elements: [
          {
            type: "plain_text",
            text: L.copy("line.slackSummaryOnly")
          }
        ]
      },
      // Korean only, when some generated English was kept as written.
      ...L.close([]).filter(Boolean).map(text => ({ type: "context", elements: [{ type: "plain_text", text }] }))
  ];

  return {
    text: `DiffEvidence ${priority(safeReport.summary.priority)}: ${neutralizeSlackMentions(oneLine)}`,
    blocks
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
