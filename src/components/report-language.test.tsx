import { readFileSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { DashboardReportDetail } from "@/lib/github-dashboard-view-model";
import { toQuickSummary } from "@/lib/github-dashboard-view-model";
import { reportDisplayLanguage } from "@/lib/report-display-language";
import { demoScenarios } from "@/lib/sample-data";
import type { VerificationReport } from "@/lib/types";
import { generateVerificationReportV2FromInput } from "@/lib/verifier";

// The app language as the page would read it after mount; report rendering must not depend on it.
const app = vi.hoisted(() => ({ language: "en" as "en" | "ko" }));
vi.mock("./AppLanguageText", () => ({ useAppLanguage: () => app.language, AppLanguageText: () => null }));

const { ReportView } = await import("./ReportView");
const { DetailedEvidence, QuickSummaryPanel } = await import("./PublicGitHubDashboard");
const { reportCopy } = await import("./report-copy");
const { reportViewCopy } = await import("./report-view-copy");

const fixtures = join(__dirname, "../lib/__fixtures__/e85-stored-reports");
const stored = (file: string) => JSON.parse(readFileSync(join(fixtures, file), "utf8")) as Record<string, any>;
const HANGUL = /[가-힣]/;

/** A full saved report carrying a stored purpose review (generated in its own language) and its summary. */
function fullReport(file: string): VerificationReport {
  const base = generateVerificationReportV2FromInput(demoScenarios.clean);
  const saved = stored(file);
  return { ...base, purposeReview: saved.purposeReview, purposeAssessmentSummary: saved.purposeAssessmentSummary } as VerificationReport;
}
function detailOf(report: VerificationReport, extra: Partial<DashboardReportDetail> = {}) {
  return { id: "saved", pullRequestNumber: 7, headSha: "a".repeat(40), createdAt: "2026-12-01T00:00:00Z", freshness: "current", copyEligible: true, repositoryFullName: "owner/repo", report: report as unknown as DashboardReportDetail["report"], ...extra } as DashboardReportDetail;
}
function screens(report: VerificationReport, extra: Partial<DashboardReportDetail> = {}) {
  const detail = detailOf(report, extra);
  return [
    renderToStaticMarkup(<ReportView report={report} />),
    renderToStaticMarkup(<ReportView report={report} mode="summary" />),
    renderToStaticMarkup(<QuickSummaryPanel detail={detail} quickSummary={toQuickSummary(detail)} demoMode={false} showDetailedEvidence onShowDetail={() => {}} />),
    renderToStaticMarkup(<DetailedEvidence detail={detail} demoMode={false} />)
  ].join("\n");
}
function inApp<T>(language: "en" | "ko", work: () => T): T {
  app.language = language;
  try { return work(); } finally { app.language = "en"; }
}
/** Every fixed multi-word English label the report reader can show. */
function englishLabels(): string[] {
  const leaves = (value: unknown): string[] => typeof value === "string" ? [value] : value && typeof value === "object" ? Object.values(value).flatMap(leaves) : [];
  return [...new Set([...leaves(reportViewCopy("en")), ...leaves(reportCopy("en"))])].filter(label => /\s/.test(label.trim()) && label.length > 8);
}
const visibleText = (html: string) => html.replace(/<[^>]+>/g, "\n").replace(/&amp;/g, "&").replace(/&#x27;/g, "'").replace(/&quot;/g, '"');

beforeEach(() => { app.language = "en"; });

describe("report display language rule", () => {
  it("uses the stored locale first", () => {
    expect(reportDisplayLanguage({ purposeReview: { locale: "ko", clauses: [] } })).toBe("ko");
    expect(reportDisplayLanguage({ purposeReview: { locale: "en", clauses: [{ purpose: "한국어 목적" }] } })).toBe("en");
    expect(reportDisplayLanguage(fullReport("a-07.json"))).toBe("ko");
    expect(reportDisplayLanguage(fullReport("a-04.json"))).toBe("en");
  });
  it("detects an older report without a stored locale from Hangul in its generated reading text", () => {
    const withoutLocale = (file: string) => { const report = fullReport(file) as any; const { locale: _drop, ...review } = report.purposeReview; return { ...report, purposeReview: review }; };
    for (const file of ["a-07.json", "b-01.json", "b-03.json"]) expect(reportDisplayLanguage(withoutLocale(file)), file).toBe("ko");
    for (const file of ["a-04.json", "a-14.json", "b-14.json"]) expect(reportDisplayLanguage(withoutLocale(file)), file).toBe("en");
    expect(reportDisplayLanguage({ purposeReview: { clauses: [{ purpose: "Keep sessions", changeDescriptions: [{ text: "세션을 유지합니다." }] }] } })).toBe("ko");
    expect(reportDisplayLanguage({ requirements: [{ requirementText: "로그인 유지", reviewerNote: "Evidence appears connected to this criterion." }] })).toBe("en");
    expect(reportDisplayLanguage({ requirements: [{ requirementText: "Keep login", reviewerNote: "근거가 연결되어 있습니다." }] })).toBe("ko");
  });
  it("falls back to English", () => {
    for (const value of [undefined, null, {}, { purposeReview: { locale: "fr", clauses: [] } }, { source: { title: "로그인 수정" }, requirements: [] }]) expect(reportDisplayLanguage(value)).toBe("en");
  });
});

describe("report labels follow the report, not the app", () => {
  it.each(["a-07.json", "b-01.json", "b-03.json"])("%s: a Korean report renders Korean labels in every app language", file => {
    const report = fullReport(file);
    const asEnglishApp = inApp("en", () => screens(report));
    const asKoreanApp = inApp("ko", () => screens(report));
    expect(asKoreanApp).toBe(asEnglishApp);
    for (const label of ["검증 보고서", "위험과 범위", "테스트 근거", "확인 우선순위", "실행 근거"]) expect(asEnglishApp).toContain(label);
    const text = visibleText(asEnglishApp);
    const leaked = englishLabels().filter(label => text.includes(label));
    expect(leaked).toEqual([]);
  });
  it.each(["a-04.json", "a-14.json", "b-14.json"])("%s: an English report renders no Korean in every app language", file => {
    const report = fullReport(file);
    const asEnglishApp = inApp("en", () => screens(report));
    const asKoreanApp = inApp("ko", () => screens(report));
    expect(asKoreanApp).toBe(asEnglishApp);
    expect(asEnglishApp).toContain("Verification report");
    expect(asEnglishApp).not.toMatch(HANGUL);
  });
  it("an older report with Korean generated notes reads Korean; Korean source text alone does not", () => {
    const base = generateVerificationReportV2FromInput(demoScenarios.clean);
    const korean = { ...base, requirements: base.requirements.map(item => ({ ...item, reviewerNote: "이 기준에 근거가 연결되어 있습니다." })) };
    const koreanSourceOnly = { ...base, requirements: base.requirements.map(item => ({ ...item, requirementText: "로그인 상태를 유지한다" })) };
    expect(renderToStaticMarkup(<ReportView report={korean} />)).toContain("검증 보고서");
    const english = renderToStaticMarkup(<ReportView report={koreanSourceOnly} />);
    expect(english).toContain("Verification report");
    expect(english).not.toContain("검증 보고서");
  });
});

describe("messages around a report follow the app", () => {
  it("shows a refresh failure in the app language and leaves the report as it was", () => {
    const report = fullReport("a-07.json");
    const notice = /<p class="dashboard-boundary dashboard-notice"[^>]*>.*?<\/p>/;
    const panel = (language: "en" | "ko") => inApp(language, () => { const detail = detailOf(report, { freshness: "refresh_failed" }); return renderToStaticMarkup(<QuickSummaryPanel detail={detail} quickSummary={toQuickSummary(detail)} demoMode={false} showDetailedEvidence={false} onShowDetail={() => {}} />); });
    const english = panel("en"), korean = panel("ko");
    expect(english.match(notice)?.[0]).toContain(reportCopy("en").analysisRefreshFailed);
    expect(english.match(notice)?.[0]).toContain('lang="en"');
    expect(korean.match(notice)?.[0]).toContain(reportCopy("ko").analysisRefreshFailed);
    expect(english.replace(notice, "")).toBe(korean.replace(notice, ""));
  });
});
