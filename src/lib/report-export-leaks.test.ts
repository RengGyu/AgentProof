import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { englishExportCases, exportDetail, koreanExportCases, type ExportCase } from "./__fixtures__/report-export-cases";
import { dashboardReportsToMarkdown, dashboardReportToMarkdown, selectedReportToText } from "./dashboard-report-export";
import { presentOrdinaryDocumentationSummary } from "./general-pr-documentation-presentation";
import { presentOrdinaryStaticSummary } from "./general-pr-static-types-presentation";
import { reportToGitHubComment, reportToMarkdown } from "./markdown";
import { getExecutionEvidenceItems } from "./execution-evidence";
import { localizeReportText, reportCopyCode } from "./report-copy-codes";
import { buildDashboardPrEvidenceReview, buildPrEvidenceReview, usesPrEvidenceReview } from "./pr-evidence-review";
import { reportDisplayLanguage } from "./report-display-language";
import { exportText, ORIGINAL_TEXT_NOTE } from "./report-export-copy";
import { reportToSlackPayload, type SlackWebhookPayload } from "./slack";
import type { VerificationReport, VerificationReportV2 } from "./types";

/** Every text export of one report, by name. JSON export is structured data and is left out on purpose. */
function exportsOf(report: VerificationReport): Record<string, string> {
  const detail = exportDetail(report);
  const v2 = report as VerificationReportV2;
  return {
    markdown: reportToMarkdown(report),
    dashboardMarkdown: dashboardReportToMarkdown(detail),
    repositoryMarkdown: dashboardReportsToMarkdown([detail]),
    selectedText: selectedReportToText(detail),
    selectedMarkdown: selectedReportToText(detail, "", "markdown"),
    slack: slackText(reportToSlackPayload(report, "https://example.test/reports/1")),
    // Predicate lines as a Korean report shows them: the stored English looked up by exact match.
    ...(v2.ordinaryDocumentationSummary ? { documentation: presentOrdinaryDocumentationSummary(v2.ordinaryDocumentationSummary).map(line => exportText(reportDisplayLanguage(report)).text(line)).join("\n") } : {}),
    ...(v2.ordinaryStaticSummary ? { static: presentOrdinaryStaticSummary(v2.ordinaryStaticSummary).map(line => exportText(reportDisplayLanguage(report)).text(line)).join("\n") } : {})
  };
}

function slackText(payload: SlackWebhookPayload): string {
  const parts = [payload.text];
  for (const block of payload.blocks as Array<Record<string, any>>) {
    if (block.text?.text) parts.push(block.text.text);
    for (const field of block.fields ?? []) parts.push(field.text);
    for (const element of block.elements ?? []) parts.push(element.text);
  }
  return parts.join("\n");
}

/** Material shown exactly as recorded: PR quotes, paths, ids, check names, stored model prose. */
function verbatimOf({ report, modelProse }: ExportCase): string[] {
  const review = usesPrEvidenceReview(report) ? buildPrEvidenceReview(report) : undefined;
  const dashboardReview = buildDashboardPrEvidenceReview(exportDetail(report));
  const values = [
    report.source.title, report.source.url ?? "",
    ...report.requirements.flatMap(item => [item.requirementText, item.requirementId]),
    ...report.proofGraph.nodes.flatMap(node => [node.requirementText, ...node.firstFiles]),
    ...report.reviewPriority.map(item => item.path),
    ...report.testing.missingTests.map(item => item.path),
    ...report.evidenceIndex.flatMap(item => [item.id, item.label, item.locator ?? ""]),
    ...(review ? [...review.objectives.flatMap(item => [item.text, ...[...item.code, ...item.tests, ...item.execution, ...(item.moreContext ?? [])].map(entry => entry.label)]), ...review.changes.map(item => item.label)] : []),
    ...quotedMaterial([
      ...report.evidenceIndex.map(item => item.summary),
      ...(review ? [...review.objectives.flatMap(item => [item.firstInspection, ...item.code, ...item.tests, ...item.execution, ...(item.moreContext ?? [])]), ...review.changes].flatMap(item => item?.candidateBasis ? [item.candidateBasis] : []) : []),
      ...getExecutionEvidenceItems(report.evidenceIndex).map(item => item.displaySummary),
      ...[...(report.scope.provenance ?? []), ...report.testing.missingTests.flatMap(item => item.provenance ?? [])].map(item => item.evidenceText)
    ]),
    ...(dashboardReview ? [...dashboardReview.objectives.flatMap(item => [...(item.firstInspection ? [item.firstInspection] : []), ...item.code, ...item.tests, ...item.execution, ...(item.moreContext ?? [])]), ...dashboardReview.changes].map(item => item.label) : []),
    "owner/repo", "a".repeat(40), "2026-12-01T00:00:00Z", "https://example.test/reports/1",
    ...modelProse
  ];
  return [...new Set(values.filter(value => value && value.length > 1))].sort((a, b) => b.length - a.length);
}

/** Evidence text shown as source material: the parts its localization keeps verbatim, or all of it when unknown. */
function quotedMaterial(values: string[]): string[] {
  return values.flatMap(value => {
    const segments = localizeReportText(value, "ko");
    if (segments.length === 1 && typeof segments[0] === "object" && "original" in segments[0]) return [value];
    return segments.flatMap(segment => typeof segment === "object" && "verbatim" in segment ? [segment.verbatim] : []);
  });
}

/** Product words kept in Latin script inside Korean copy, and check names. */
const KOREAN_COPY_TERMS = /\b(?:GitHub|PR|CI|Lint|Typecheck|diff|SHA|ID|URL|Markdown|JSON|AgentProof|DiffEvidence)\b/g;

const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** Markdown escapes written by the purpose-review formatter. */
const unescapeMarkdown = (value: string) => value.replace(/\\([\\`*_{}[\]()#+\-.!|<>~])/g, "$1");
/** File paths and path:line references are identifiers, shown as written. */
const PATH = /[\w.@/-]*[\w-]\.[A-Za-z]{1,5}(?::\d+(?:[–-]\d+)?)?\b/g;

/** Lines of a text export a reader sees as generated English, with verbatim material removed. */
export function englishLines(text: string, verbatim: string[]): string[] {
  let body = unescapeMarkdown(text).replace(/```[\s\S]*?```/g, " ").replace(/\]\([^)\s]+\)/g, "]").replace(/https?:\/\/\S+/g, " ");
  for (const value of verbatim) body = body.replace(new RegExp(`(?<![A-Za-z])${escapeRegExp(unescapeMarkdown(value))}(?![A-Za-z])`, "g"), " ");
  body = body.replace(/`[^`\n]*`/g, " ").replace(/<\/?[a-z]+>/gi, " ").replace(PATH, " ");
  const proseWords = new Set(verbatim.flatMap(value => unescapeMarkdown(value).match(/[A-Za-z]{3,}/g) ?? []));
  return body.split("\n")
    .map(line => line.replace(/[*#>_|-]+/g, " ").replace(/\s+/g, " ").trim())
    .filter(line => {
      const latin = line.replace(KOREAN_COPY_TERMS, "").match(/[A-Za-z]{3,}/g) ?? [];
      if (!latin.length) return false;
      // A Korean line whose Latin words all come from quoted or model-written material (identifiers inside prose).
      return !(/[가-힣]/.test(line) && latin.every(word => proseWords.has(word)));
    })
    .map(line => line.replace(/\d+/g, "#"));
}

/**
 * Older-format requirement cards (dashboard-requirement-view-model) are left as written by decision: reports in that
 * format are read as English. If such a card does reach a Korean export, it shows as written and the export closes
 * with the original-text line.
 */
const KEPT_BY_DECISION = ["Review the key evidence gap and next action."];

function koreanExportLeaks(): string[] {
  const leaks = new Set<string>();
  for (const item of koreanExportCases()) {
    const verbatim = [...verbatimOf(item), ...KEPT_BY_DECISION];
    for (const [kind, text] of Object.entries(exportsOf(item.report))) for (const line of englishLines(text, verbatim)) leaks.add(`${kind}: ${line}`);
  }
  return [...leaks].sort();
}

describe("Korean reports export no generated English", () => {
  // Before the export copy table (831d727b) this listed 394 lines (and the screen 8 predicate runs); docs/review-requests/report-export-leaks-baseline.txt keeps both lists.
  it("lists every English line left in Korean Markdown, Slack and predicate text", () => {
    const leaks = koreanExportLeaks();
    console.info(`[report-export-leaks] ${leaks.length} English lines in Korean exports`);
    if (process.env.LEAK_DUMP) writeFileSync(process.env.LEAK_DUMP, leaks.join("\n"));
    expect(leaks).toEqual([]);
  });

  it("closes a Korean export with one original-text line when English stays as written, never an English one", () => {
    let closed = 0;
    for (const { report } of koreanExportCases()) for (const text of Object.values(exportsOf(report))) {
      if (KEPT_BY_DECISION.some(sentence => text.includes(sentence))) {
        expect(text.split(ORIGINAL_TEXT_NOTE).length - 1).toBe(1);
        closed += 1;
      }
    }
    expect(closed).toBeGreaterThan(0);
    for (const { report } of englishExportCases()) for (const text of Object.values(exportsOf(report))) expect(text).not.toContain(ORIGINAL_TEXT_NOTE);
  });

  it("keeps the agent re-prompt body as written in a Korean export", () => {
    const [{ report }] = koreanExportCases().filter(item => item.name.endsWith("older-v1"));
    expect(reportToMarkdown(report)).toContain(report.reprompt.prompt.split("\n")[0]);
  });
});

const HASHES = join(__dirname, "__fixtures__/report-export-en-hashes.json");
const sha = (text: string) => createHash("sha256").update(text).digest("hex");

describe("English reports export the same bytes as before", () => {
  it("matches the recorded hash of every export", () => {
    const actual: Record<string, string> = {};
    for (const { name, report } of englishExportCases()) {
      for (const [kind, text] of Object.entries({ ...exportsOf(report), githubComment: reportToGitHubComment(report) })) actual[`${name}/${kind}`] = sha(text);
    }
    if (process.env.HASH_WRITE) writeFileSync(HASHES, `${JSON.stringify(actual, null, 2)}\n`);
    expect(actual).toEqual(JSON.parse(readFileSync(HASHES, "utf8")));
  });
});

describe("scoped predicate lines", () => {
  // The presenters stay import-free (scripts load them directly), so the table must know every line they write.
  it("maps every documentation and static line, in every state, to its code by exact match", () => {
    const states = ["supported", "contradicted", "unavailable"] as const;
    const kinds = ["linked_issue", "pr_body", "pr_title", "provided_requirement"] as const;
    for (const sourceKind of kinds) for (const state of states) for (const legacyRequirementId of [null, "req_3"]) {
      const [line] = presentOrdinaryDocumentationSummary({ version: 1, scope: "literal_presence_only", predicates: [{ sourceKind, sourceOrdinal: 4, legacyRequirementId, state }] });
      expect(reportCopyCode(line)?.code, line).toBe("documentation.predicate");
    }
    for (const sourceKind of kinds) for (const lookupIncomplete of [true, false]) {
      const [line] = presentOrdinaryStaticSummary({ version: 1, scope: "direct_union_membership_only", interpretation: "hypothesis", lookupScope: "changed_files_only", lookupIncomplete, predicates: [{ sourceKind, sourceOrdinal: 2, artifactCounts: { present: 1, absent: 2, unavailable: 0 } }] });
      expect(reportCopyCode(line)?.code, line).toBe("static.predicate");
    }
  });
});

