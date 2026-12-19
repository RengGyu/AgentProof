import { reportFixedCopy, reportTemplateCopy, type ReportFixedCode } from "./report-copy-codes";
import type { ReportLanguage } from "./tenant-report-language";
import type { GeneralPrAssessmentSummaryV1 } from "./types";

export interface GeneralPrAssessmentPresentationV1 {
  heading: string;
  conclusionLabel: string;
  sourceLabel: string;
  countsLabel: string;
  reasonLabels: string[];
}

/**
 * Converts the target-free summary into fixed reviewer copy. This module
 * deliberately has no access to targets, paths, source spans, or raw text.
 */
export function presentGeneralPrAssessmentSummary(
  assessment: GeneralPrAssessmentSummaryV1,
  language: ReportLanguage = "en"
): GeneralPrAssessmentPresentationV1 {
  // Copy comes from the code-keyed table; English is the stored wording, byte for byte.
  const copy = (code: ReportFixedCode) => reportFixedCopy(code, language);
  return {
    heading: copy("assessment.heading"),
    conclusionLabel: copy(conclusionLabel(assessment.overallConclusion)),
    sourceLabel: copy(sourceLabel(assessment.sourceState)),
    countsLabel: countLabel(assessment, copy),
    reasonLabels: [...assessment.reasonCodes.map(reason => copy(`assessment.reason.${reason}`)), ...observationLabels(assessment, language)]
  };
}

function conclusionLabel(
  conclusion: GeneralPrAssessmentSummaryV1["overallConclusion"]
): ReportFixedCode {
  if (conclusion === "evidence_supports_stated_change") return "assessment.conclusion.evidence_supports_stated_change";
  if (conclusion === "evidence_partial") return "assessment.conclusion.evidence_partial";
  if (conclusion === "attention_required") return "assessment.conclusion.attention_required";
  if (conclusion === "collection_blocked") return "assessment.conclusion.collection_blocked";
  if (conclusion === "no_assessable_claims") return "assessment.conclusion.no_assessable_claims";
  return "assessment.conclusion.other";
}

function observationLabels(assessment: GeneralPrAssessmentSummaryV1, language: ReportLanguage): string[] {
  const observations = assessment.observations;
  if (!observations) return [];
  const copy = (code: ReportFixedCode) => reportFixedCopy(code, language);
  const labels = [reportTemplateCopy("assessment.observation.inventory", { artifacts: String(observations.inventory.changedArtifacts), tests: String(observations.inventory.changedTestCandidates) }, language)];
  if (observations.inventory.state === "incomplete") labels.push(copy("assessment.observation.inventoryIncomplete"));
  if (observations.inventory.state === "unavailable") labels.push(copy("assessment.observation.inventoryUnavailable"));
  if (observations.links.state === "proposed") {
    const relations = observations.links.supports + observations.links.tests + observations.links.implements + observations.links.contradicts;
    labels.push(reportTemplateCopy("assessment.observation.proposed", { objectives: String(observations.links.linkedObjectives), relations: String(relations) }, language));
  }
  if (observations.links.state === "none_proposed") labels.push(copy("assessment.observation.noneProposed"));
  if (observations.links.state === "not_attempted") labels.push(copy("assessment.observation.notAttempted"));
  if (observations.links.state === "unavailable") labels.push(copy("assessment.observation.linkUnavailable"));
  if (observations.coverage.source === "sampled" || observations.coverage.evidence === "sampled") labels.push(copy("assessment.observation.sampled"));
  if (observations.coverage.source === "incomplete" || observations.coverage.evidence === "incomplete") labels.push(copy("assessment.observation.coverageIncomplete"));
  labels.push(copy("assessment.observation.globalCi"));
  return labels;
}

function sourceLabel(sourceState: GeneralPrAssessmentSummaryV1["sourceState"]): ReportFixedCode {
  if (sourceState === "linked_issue") return "assessment.source.linked_issue";
  if (sourceState === "pr_author_claim") return "assessment.source.pr_author_claim";
  if (sourceState === "mixed") return "assessment.source.mixed";
  if (sourceState === "missing") return "assessment.source.missing";
  return "assessment.source.other";
}

function countLabel(assessment: GeneralPrAssessmentSummaryV1, copy: (code: ReportFixedCode) => string): string {
  const keys: Array<keyof GeneralPrAssessmentSummaryV1["counts"]> = ["evidence_supported", "evidence_partial", "not_demonstrated", "contradicted", "blocked", "not_assessable"];
  return keys
    .filter((key) => assessment.counts[key] > 0)
    .map((key) => `${copy(`assessment.count.${key}`)}: ${assessment.counts[key]}`)
    .join(" · ") || copy("assessment.count.none");
}
