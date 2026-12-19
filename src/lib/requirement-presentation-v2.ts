import type { RequirementStatus, VerificationReport, VerificationReportV2 } from "./types";
import type { VerificationContractStateV2 } from "./verification-contract-v2";
import { ordinaryRequirementStatus } from "./ordinary-requirement-outcome-contract";
import { reportFixedCopy, type ReportFixedCode } from "./report-copy-codes";
import type { ReportLanguage } from "./tenant-report-language";

export interface RequirementPresentationV2 {
  requirementId: string;
  outcome: RequirementStatus;
  observedEvidence: RequirementStatus;
  /** States whether references can be shown on this report surface, never whether evidence exists in private storage. */
  evidenceVisibility: "available" | "not_recorded" | "omitted_for_summary";
  evidenceVisibilityLabel: string;
  authority: VerificationContractStateV2;
  outcomeLabel: string;
  outcomeBasis: string;
  observationLabel: string;
  /** Bounded contract/criterion gap kind, never a raw evidence excerpt. */
  reasonCode: string | null;
  primaryGap: string | null;
}

export function isVerificationReportV2(report: unknown): report is VerificationReportV2 {
  if (!report || typeof report !== "object") return false;
  const candidate = report as Partial<VerificationReportV2>;
  return candidate.reportSchemaVersion === "verification-report.v2" &&
    Array.isArray(candidate.verificationContract?.gaps) &&
    Array.isArray(candidate.verificationContract?.objectives);
}

/** Labels come from the code-keyed copy table in the report's language (English by default, as stored). */
export function deriveRequirementPresentationV2(
  report: VerificationReportV2,
  requirementId: string,
  language: ReportLanguage = "en"
): RequirementPresentationV2 {
  const copy = (code: ReportFixedCode) => reportFixedCopy(code, language);
  const requirement = report.requirements.find((item) => item.requirementId === requirementId);
  if (!requirement) throw new Error(`Unknown requirement presentation: ${requirementId}`);

  const ordinary = report.ordinaryRequirementOutcomes?.requirements.find(row => row.requirementId === requirementId);
  if (ordinary) {
    const outcome = ordinaryRequirementStatus(ordinary);
    const evidenceVisibility = evidenceVisibilityFor(report, requirement.evidenceRefs.length);
    return { requirementId, outcome, observedEvidence: requirement.evidenceStatus ?? "unclear", evidenceVisibility, evidenceVisibilityLabel: copy(evidenceVisibilityLabel(evidenceVisibility)), authority: ordinary.authority,
      outcomeLabel: copy(outcome === "met" ? "requirement.ordinary.outcomeFulfilled" : outcome === "missing" ? "requirement.ordinary.outcomeViolated" : outcome === "partial" ? "requirement.outcome.authorClaimPartial" : "requirement.ordinary.outcomeNotVerified"),
      outcomeBasis: copy(ordinary.interpretation === "unavailable" ? "requirement.ordinary.basisUninterpreted" : outcome === "unclear" ? "requirement.ordinary.basisUnavailable" : "requirement.ordinary.basisChecked"),
      observationLabel: copy(observationLabel(requirement.evidenceStatus ?? "unclear")), reasonCode: ordinary.reason, primaryGap: outcome === "met" ? null : ordinary.reason };
  }

  const authority = report.verificationContract.state;
  const outcome = safeOutcome(authority, requirement.status);
  const observedEvidence = requirement.evidenceStatus ?? requirement.status;
  const evidenceVisibility = evidenceVisibilityFor(report, requirement.evidenceRefs.length);

  const reasonCode = primaryGap(report, requirementId);
  return {
    requirementId,
    outcome,
    observedEvidence,
    evidenceVisibility,
    evidenceVisibilityLabel: copy(evidenceVisibilityLabel(evidenceVisibility)),
    authority,
    outcomeLabel: copy(outcomeLabel(authority, outcome)),
    outcomeBasis: copy(outcomeBasis(authority, outcome)),
    observationLabel: copy(observationLabel(observedEvidence)),
    reasonCode,
    primaryGap: reasonCode
  };
}

function evidenceVisibilityFor(
  report: VerificationReportV2,
  requirementEvidenceRefCount: number
): RequirementPresentationV2["evidenceVisibility"] {
  if (report.authenticity?.trust === "portable_unverified") return "omitted_for_summary";
  return requirementEvidenceRefCount > 0 ? "available" : "not_recorded";
}

function evidenceVisibilityLabel(visibility: RequirementPresentationV2["evidenceVisibility"]): ReportFixedCode {
  if (visibility === "omitted_for_summary") return "requirement.visibility.omitted";
  if (visibility === "available") return "requirement.visibility.available";
  return "requirement.visibility.notRecorded";
}

function safeOutcome(authority: VerificationContractStateV2, outcome: RequirementStatus): RequirementStatus {
  if (authority === "absent" || authority === "invalid") return "unclear";
  if (authority === "author_claim" && outcome === "met") return "partial";
  return outcome;
}

function outcomeLabel(authority: VerificationContractStateV2, outcome: RequirementStatus): ReportFixedCode {
  if (authority === "absent") return "requirement.outcome.absent";
  if (authority === "invalid") return "requirement.outcome.invalid";
  if (authority === "author_claim" && outcome === "partial") return "requirement.outcome.authorClaimPartial";
  if (authority === "authoritative" && outcome === "met") return "requirement.outcome.supported";
  if (authority === "authoritative" && outcome === "partial") return "requirement.outcome.mixed";
  if (authority === "authoritative" && outcome === "missing") return "requirement.outcome.notSupported";
  if (authority === "author_claim" && outcome === "missing") return "requirement.outcome.authorClaimNotSupported";
  if (authority === "author_claim" && outcome === "unclear") return "requirement.outcome.authorClaimNoOutcome";
  return "requirement.outcome.noOutcome";
}

function outcomeBasis(authority: VerificationContractStateV2, outcome: RequirementStatus): ReportFixedCode {
  if (authority === "absent") return "requirement.basis.absent";
  if (authority === "invalid") return "requirement.basis.invalid";
  if (authority === "author_claim" && outcome === "partial") return "requirement.basis.authorClaimPartial";
  if (authority === "author_claim" && outcome === "missing") return "requirement.basis.authorClaimMissing";
  if (authority === "author_claim") return "requirement.basis.authorClaimUndecided";
  if (outcome === "met") return "requirement.basis.met";
  if (outcome === "partial") return "requirement.basis.partial";
  if (outcome === "missing") return "requirement.basis.missing";
  return "requirement.basis.incomplete";
}

function observationLabel(status: RequirementStatus): ReportFixedCode {
  if (status === "met") return "requirement.observation.met";
  if (status === "partial") return "requirement.observation.partial";
  if (status === "missing") return "requirement.observation.missing";
  return "requirement.observation.unclear";
}

function primaryGap(report: VerificationReportV2, requirementId: string): string | null {
  const reportGap = report.verificationContract.gaps[0]?.kind;
  if (reportGap) return reportGap;

  const objective = report.verificationContract.objectives.find((item) => item.requirementId === requirementId);
  const criterion = objective?.criterionResults.find((item) => item.state !== "satisfied");
  return criterion?.gapKinds[0] ?? fallbackGap(criterion?.state);
}

function fallbackGap(state: "satisfied" | "violated" | "incomplete" | "unavailable" | undefined): string | null {
  if (state === "violated") return "criterion_violated";
  if (state === "incomplete") return "evidence_incomplete";
  if (state === "unavailable") return "evidence_unavailable";
  return null;
}
