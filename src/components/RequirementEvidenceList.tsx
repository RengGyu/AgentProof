import { createElement } from "react";
import { CheckCircle2, CircleAlert, HelpCircle, XCircle } from "lucide-react";
import type { DashboardRequirementViewModel } from "@/lib/dashboard-requirement-view-model";
import type { ReportLanguage } from "@/lib/tenant-report-language";
import { reportViewCopy, type ReportViewCopy } from "./report-view-copy";
import { ReportText } from "./ReportText";

/** Generated text in the report's language (code-keyed copy); English stays as stored. */
const text = (value: string, quoted = false) => createElement(ReportText, { text: value, quoted });

/** language: the report's own language (reportDisplayLanguage), not the app setting. */
export function RequirementEvidenceList({ requirements, language = "en" }: { requirements: DashboardRequirementViewModel[]; language?: ReportLanguage }) {
  const v = reportViewCopy(language);
  return createElement("div", { className: "requirement-evidence-list", lang: language === "ko" ? "ko" : undefined }, requirements.map((requirement) => createElement("article", { className: "requirement-evidence-card", key: requirement.requirementId },
    createElement("div", { className: "requirement-evidence-card-header" },
      createElement("div", { className: "requirement-evidence-heading" }, createElement("h6", null, requirement.objectiveText !== undefined ? text(requirement.objectiveText, true) : v.requirementN(requirement.requirementId)))
    ),
    createElement("p", { className: `requirement-explanation ${requirement.explanation.state}` }, createElement("span", { className: "requirement-explanation-label" }, toExplanationLabel(requirement.explanation.state, requirement.actionIncluded, v)), text(requirement.explanation.text)),
    requirement.primaryGap ? createElement("p", { className: "requirement-primary-gap" }, createElement("strong", null, v.keyGap), " ", text(requirement.primaryGap)) : null,
    requirement.nextAction ? createElement("p", { className: "requirement-next-action" }, createElement("strong", null, v.next), " ", text(requirement.nextAction)) : null,
    requirement.inspectFirst && !requirement.nextAction ? createElement("p", { className: "requirement-inspect-first" }, createElement("strong", null, v.inspectFirstColon), " ", text(requirement.inspectFirst, true)) : null,
    createElement(RequirementEvidenceDisclosure, { requirement, v })
  )));
}

/* Keep provenance available without squeezing the objective beside an open panel. */
function RequirementEvidenceDisclosure({ requirement, v }: { requirement: DashboardRequirementViewModel; v: ReportViewCopy }) {
  return createElement("details", { className: "requirement-evidence-disclosure", name: "requirement-evidence" },
    createElement("summary", null,
      createElement("span", { className: `requirement-coverage-status ${requirement.coverageStatus ?? requirement.status}` }, createElement("span", { className: "requirement-coverage-label" }, requirement.coverageHeading ?? v.evidenceCoverage), createElement(RequirementStatusIcon, { status: requirement.coverageStatus ?? requirement.status }), " ", createElement("span", null, requirement.coverageLabel)),
      createElement("span", { className: "requirement-evidence-disclosure-action" }, v.evidenceDetails)
    ),
    createElement("div", { className: "requirement-evidence-disclosure-content" },
      createElement("p", null, v.coverageBasis),
      createElement("p", null, v.requirementId(requirement.requirementId)),
      createElement("p", null, text(requirement.coverageMeaning)),
      requirement.outcomeLabel && requirement.outcomeMeaning
        ? createElement("p", null, createElement("strong", null, v.requirementOutcome), text(`${requirement.outcomeLabel}. ${requirement.outcomeMeaning}`))
        : null,
      requirement.sourceAuthorityLabel
        ? createElement("p", null, v.requirementSource(requirement.sourceAuthorityLabel))
        : null,
      requirement.sourceAuthorityMeaning
        ? createElement("p", null, text(requirement.sourceAuthorityMeaning))
        : null,
      createElement("p", null, v.evidenceReferences(requirement.evidenceRefs.length)),
      createElement("p", null, requirement.evidenceRefs.length > 0 ? v.evidenceIds(requirement.evidenceRefs.join(", ")) : v.noEvidenceReferences),
      requirement.proofEvidence && requirement.proofEvidence.length > 0
        ? createElement("div", null, createElement("strong", null, v.capturedProof), createElement("ul", null, requirement.proofEvidence.map((item, index) => createElement("li", { key: `${requirement.requirementId}:proof:${index}` }, text(item, true)))))
        : null,
      requirement.deterministicGaps.length > 0
        ? createElement("div", null, createElement("strong", null, v.deterministicGaps), createElement("ul", null, requirement.deterministicGaps.map((gap, index) => createElement("li", { key: `${requirement.requirementId}:gap:${index}` }, text(gap)))))
        : createElement("p", null, v.noDeterministicGap),
      requirement.semanticEvidenceIds.length > 0 ? createElement("p", null, v.supportingIds(requirement.semanticEvidenceIds.join(", "))) : null,
      requirement.uncertainties.length > 0 ? createElement("p", null, v.assessmentUncertainty(requirement.uncertainties.join(", "))) : null
    )
  );
}

function RequirementStatusIcon({ status }: { status: string }) {
  const Icon = status === "met" ? CheckCircle2 : status === "missing" ? XCircle : status === "unclear" ? HelpCircle : CircleAlert;
  return createElement(Icon, { "aria-hidden": true, focusable: "false", size: 16 });
}

function toExplanationLabel(state: DashboardRequirementViewModel["explanation"]["state"], actionIncluded: boolean, v: ReportViewCopy): string {
  if (state === "assessment" || state === "guidance") return actionIncluded ? v.explanation.evidenceNext : v.explanation.evidence;
  if (state === "unavailable") return v.explanation.supporting;
  return v.explanation.note;
}
