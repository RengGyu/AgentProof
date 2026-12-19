import { readFileSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { DashboardReportDetail } from "@/lib/github-dashboard-view-model";
import { toQuickSummary } from "@/lib/github-dashboard-view-model";
import { demoScenarios } from "@/lib/sample-data";
import type { VerificationReport } from "@/lib/types";
import { generateVerificationReportV2FromInput } from "@/lib/verifier";

// Report text must not depend on the app language; render as a Korean app.
vi.mock("./AppLanguageText", () => ({ useAppLanguage: () => "ko", AppLanguageText: () => null }));

const { ReportView } = await import("./ReportView");
const { QuickSummaryPanel } = await import("./PublicGitHubDashboard");

const fixtures = join(__dirname, "../lib/__fixtures__/e85-stored-reports");
const KOREAN_FIXTURES = ["a-07.json", "b-01.json", "b-03.json"];

/** Each demo scenario's generated report, carrying a stored Korean purpose review and its stored limitation codes. */
function koreanReports(): Array<{ name: string; report: VerificationReport; modelProse: string[] }> {
  return Object.entries(demoScenarios).flatMap(([scenario, input]) => KOREAN_FIXTURES.map(file => {
    const saved = JSON.parse(readFileSync(join(fixtures, file), "utf8")) as Record<string, any>;
    const base = generateVerificationReportV2FromInput(input);
    const report = { ...base, purposeReview: saved.purposeReview, purposeAssessmentSummary: saved.purposeAssessmentSummary, limitations: [...base.limitations, ...saved.limitations] } as VerificationReport;
    return { name: `${scenario}/${file}`, report, modelProse: strings(saved.purposeReview) };
  }));
}

function screens(report: VerificationReport): string[] {
  const detail = { id: "saved", pullRequestNumber: 7, headSha: "a".repeat(40), createdAt: "2026-12-01T00:00:00Z", freshness: "current", copyEligible: true, repositoryFullName: "owner/repo", report } as unknown as DashboardReportDetail;
  return [
    renderToStaticMarkup(<ReportView report={report} />),
    renderToStaticMarkup(<ReportView report={report} mode="summary" />),
    renderToStaticMarkup(<QuickSummaryPanel detail={detail} quickSummary={toQuickSummary(detail)} demoMode={false} showDetailedEvidence onShowDetail={() => {}} />)
  ];
}

/** Stored model-written prose (purpose review) is written in the report language; identifiers inside it stay as written. */
const strings = (value: unknown): string[] => typeof value === "string" ? [value] : value && typeof value === "object" ? Object.values(value).flatMap(strings) : [];

const VOID = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"]);
const decode = (text: string) => text.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&amp;/g, "&");

/**
 * Visible text runs a reader sees as report prose. Verbatim material is left out:
 * code and preformatted blocks, and anything marked translate="no" (quotes, paths, ids, check names).
 */
export function proseRuns(html: string): string[] {
  const runs: string[] = [];
  const stack: boolean[] = [];
  const token = /<!--[\s\S]*?-->|<\/([a-zA-Z0-9-]+)\s*>|<([a-zA-Z0-9-]+)((?:\s+[^\s=>/]+(?:="[^"]*")?)*)\s*(\/?)>|([^<]+)/g;
  for (const match of html.matchAll(token)) {
    const [, close, open, attrs = "", selfClosing, text] = match;
    const verbatim = stack.at(-1) ?? false;
    if (close) stack.pop();
    else if (open) {
      const skip = verbatim || /^(code|pre|script|style|svg)$/i.test(open) || /\stranslate="no"/.test(attrs) || /\saria-hidden="true"/.test(attrs);
      if (!selfClosing && !VOID.has(open.toLowerCase())) stack.push(skip);
    } else if (text && !verbatim) {
      const run = decode(text).trim();
      if (run) runs.push(run);
    }
  }
  return runs;
}

/** Product words kept in Latin script inside Korean copy. */
const KOREAN_COPY_TERMS = /\b(?:GitHub|PR|CI|diff|SHA|ID|URL|Markdown|JSON|AgentProof|DiffEvidence)\b/g;
const isEnglishProse = (run: string) => /[A-Za-z]{3,}/.test(run.replace(KOREAN_COPY_TERMS, ""));

function koreanReportLeaks(): string[] {
  const leaks = new Set<string>();
  for (const { report, modelProse } of koreanReports()) for (const html of screens(report)) for (const run of proseRuns(html)) {
    if (isEnglishProse(run) && !modelProse.some(text => text.includes(run))) leaks.add(run);
  }
  return [...leaks].sort();
}

describe("Korean reports show no generated English prose", () => {
  // Before the code-keyed table (1296be27) this listed 185 runs; docs/review-requests/report-copy-leaks-baseline.txt keeps that list.
  it("lists every English run left in Korean reports", async () => {
    const leaks = koreanReportLeaks();
    console.info(`[report-copy-leaks] ${leaks.length} English runs in Korean reports`);
    if (process.env.LEAK_DUMP) (await import("node:fs")).writeFileSync(process.env.LEAK_DUMP, leaks.join("\n"));
    expect(leaks).toEqual([]);
  });
});

const NOTE = "일부 문장은 원문(영어)으로 표시돼요.";
const count = (html: string, text: string) => html.split(text).length - 1;

describe("sentences the table does not know", () => {
  const unknown = "A sentence a later pipeline wrote that the copy table has never seen.";
  const withUnknownRisk = (report: VerificationReport): VerificationReport => ({ ...report, summary: { ...report.summary, topRisks: [unknown, ...report.summary.topRisks] } });

  it("shows the English as written, unmarked, and one closing line at the bottom of a Korean report", () => {
    const [{ report }] = koreanReports();
    const html = renderToStaticMarkup(<ReportView report={withUnknownRisk(report)} />);
    expect(html).toContain(`<span lang="en">${unknown}</span>`);
    expect(count(html, NOTE)).toBe(1);
    expect(html.indexOf(NOTE)).toBeGreaterThan(html.lastIndexOf(unknown));
    expect(html).toMatch(new RegExp(`<p class="report-original-note">${NOTE.replace(/[()]/g, "\\$&")}</p></section>$`));
    // No per-sentence badge.
    expect(html).not.toMatch(/분류되지 않은|>원문</);
  });

  it("adds no closing line when every sentence is known", () => {
    const [{ report }] = koreanReports();
    expect(renderToStaticMarkup(<ReportView report={report} />)).not.toContain(NOTE);
  });

  it("adds one closing line per report even when a report nests another report view", () => {
    // An older Korean report (no purpose review): the panel nests the evidence detail, which has its own report scope.
    const base = generateVerificationReportV2FromInput(demoScenarios["missing-tests"]);
    const report = { ...base, requirements: base.requirements.map(item => ({ ...item, reviewerNote: "이 기준에 근거가 연결되어 있습니다.", gaps: [unknown] })) } as VerificationReport;
    const html = screens(report)[2];
    expect(count(html, unknown)).toBeGreaterThan(0);
    expect(count(html, NOTE)).toBe(1);
  });

  it("never adds the line to an English report", () => {
    const base = generateVerificationReportV2FromInput(demoScenarios.clean);
    const html = renderToStaticMarkup(<ReportView report={withUnknownRisk(base)} />);
    expect(html).toContain(unknown);
    expect(html).not.toContain(NOTE);
    expect(html).not.toContain('lang="en"');
  });
});
