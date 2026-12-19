import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { DashboardReportDetail } from "../github-dashboard-view-model";
import type { OrdinaryDocumentationSummary } from "../general-pr-documentation-presentation";
import type { OrdinaryStaticSummary } from "../general-pr-static-types-presentation";
import { demoScenarios } from "../sample-data";
import type { VerificationReport } from "../types";
import { generateVerificationReport, generateVerificationReportV2FromInput } from "../verifier";

/** Test cases shared by the export leak and English-bytes tests. Values are synthetic. */

const STORED = join(__dirname, "e85-stored-reports");
export const KOREAN_STORED = ["a-07.json", "b-01.json", "b-03.json"];

export const DOCUMENTATION_SUMMARY: OrdinaryDocumentationSummary = {
  version: 1,
  scope: "literal_presence_only",
  predicates: [
    { sourceKind: "pr_body", sourceOrdinal: 1, legacyRequirementId: "req_1", state: "supported" },
    { sourceKind: "linked_issue", sourceOrdinal: 2, legacyRequirementId: null, state: "contradicted" },
    { sourceKind: "provided_requirement", sourceOrdinal: 3, legacyRequirementId: null, state: "unavailable" },
    { sourceKind: "pr_title", sourceOrdinal: 1, legacyRequirementId: null, state: "supported" }
  ]
};

export const STATIC_SUMMARY = (lookupIncomplete: boolean): OrdinaryStaticSummary => ({
  version: 1,
  scope: "direct_union_membership_only",
  interpretation: "hypothesis",
  lookupScope: "changed_files_only",
  lookupIncomplete,
  predicates: [
    { sourceKind: "pr_body", sourceOrdinal: 1, artifactCounts: { present: 1, absent: 0, unavailable: 1 } },
    { sourceKind: "linked_issue", sourceOrdinal: 2, artifactCounts: { present: 0, absent: 2, unavailable: 0 } }
  ]
});

const withPredicates = (report: VerificationReport, lookupIncomplete: boolean): VerificationReport =>
  ({ ...report, ordinaryDocumentationSummary: DOCUMENTATION_SUMMARY, ordinaryStaticSummary: STATIC_SUMMARY(lookupIncomplete) }) as VerificationReport;

const KOREAN_NOTE = "이 기준에 근거가 연결되어 있습니다.";
const koreanNotes = (report: VerificationReport): VerificationReport =>
  ({ ...report, requirements: report.requirements.map(item => ({ ...item, reviewerNote: KOREAN_NOTE })) }) as VerificationReport;

export interface ExportCase { name: string; report: VerificationReport; modelProse: string[] }

const strings = (value: unknown): string[] => typeof value === "string" ? [value] : value && typeof value === "object" ? Object.values(value).flatMap(strings) : [];

/** Korean reports: a stored Korean purpose review, and older formats (no purpose review) with Korean reviewer notes. */
export function koreanExportCases(): ExportCase[] {
  return Object.entries(demoScenarios).flatMap(([scenario, input]) => {
    const v2 = generateVerificationReportV2FromInput(input);
    const stored = KOREAN_STORED.map((file, index) => {
      const saved = JSON.parse(readFileSync(join(STORED, file), "utf8")) as Record<string, any>;
      const report = { ...v2, purposeReview: saved.purposeReview, purposeAssessmentSummary: saved.purposeAssessmentSummary, limitations: [...v2.limitations, ...saved.limitations] } as VerificationReport;
      return { name: `${scenario}/${file}`, report: withPredicates(report, index % 2 === 0), modelProse: strings(saved.purposeReview) };
    });
    return [
      ...stored,
      { name: `${scenario}/older-v2`, report: withPredicates(koreanNotes(v2), true), modelProse: [KOREAN_NOTE] },
      { name: `${scenario}/older-v1`, report: koreanNotes(generateVerificationReport(input)), modelProse: [KOREAN_NOTE] }
    ];
  });
}

/** English reports, for byte-identity of every export. */
export function englishExportCases(): ExportCase[] {
  return Object.entries(demoScenarios).flatMap(([scenario, input]) => {
    const v2 = generateVerificationReportV2FromInput(input);
    return [
      { name: `${scenario}/v2`, report: v2, modelProse: [] },
      { name: `${scenario}/v2+predicates`, report: withPredicates(v2, true), modelProse: [] },
      { name: `${scenario}/v2+predicates-complete`, report: withPredicates(v2, false), modelProse: [] },
      { name: `${scenario}/v1`, report: generateVerificationReport(input), modelProse: [] }
    ];
  });
}

export function exportDetail(report: VerificationReport): DashboardReportDetail & { repositoryFullName: string } {
  return { id: "saved", pullRequestNumber: 7, headSha: "a".repeat(40), createdAt: "2026-12-01T00:00:00Z", freshness: "current", copyEligible: true, repositoryFullName: "owner/repo", priority: report.summary.priority, report } as unknown as DashboardReportDetail & { repositoryFullName: string };
}
