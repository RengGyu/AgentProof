import { reportCopy } from '@/components/report-copy';
import { formatPurposeReview } from './shared-report-copy';
import { purposeReferenceUrl } from './pr-evidence-review';
import { getExecutionEvidenceItems, statusFromEvidenceSummary } from "./execution-evidence";
import { presentGeneralPrAssessmentSummary } from "./general-pr-assessment-presentation";
import { presentOrdinaryDocumentationSummary } from "./general-pr-documentation-presentation";
import { presentOrdinaryStaticSummary } from "./general-pr-static-types-presentation";
import { buildPrEvidenceReview, usesPrEvidenceReview, type PrEvidenceReview, type PrEvidenceReviewItem } from "./pr-evidence-review";
import { redactSecrets } from "./redact";
import { observedCheckResults, toRequirementCoverageLabel } from "./github-dashboard-view-model";
import type { VerificationReport } from "./types";
import { deriveRequirementPresentationV2, isVerificationReportV2 } from "./requirement-presentation-v2";
import { reportCodeLabel } from "./report-copy-codes";
import { reportDisplayLanguage } from "./report-display-language";
import { exportText, type ExportText, type ReportExportCode } from "./report-export-copy";

/** GitHub PR comments stay in English; owner copies follow the report language. */
const EN = exportText("en");

export const AGENTPROOF_COMMENT_MARKER = "<!-- agentproof:evidence-check:v1 -->";
const MAX_GITHUB_COMMENT_LENGTH = 12_000;

export function reportToMarkdown(report: VerificationReport): string {
  // A copied or downloaded report reads in the report's own language; English output is unchanged.
  const L = exportText(reportDisplayLanguage(report));
  if (usesPrEvidenceReview(report)) {
    return reportToReviewMarkdown(report, buildPrEvidenceReview(report), { includeMarker: false, full: true }, L);
  }
  const evidenceById = new Map(report.evidenceIndex.map((item) => [item.id, item]));
  const executionEvidence = getExecutionEvidenceItems(report.evidenceIndex);
  const strictContract = strictContractPresentation(report);
  const v2Report = isVerificationReportV2(report) ? report : undefined;
  const ordinaryPrAssessment = v2Report?.generalPrAssessmentSummary
    ? presentGeneralPrAssessmentSummary(v2Report.generalPrAssessmentSummary, L.language)
    : undefined;
  const checkLines = observedCheckResults(report.testing).map((item) => `- ${item.label}: ${L.status(item.status)}`);
  const lines = [
    `# ${L.copy("title.report")}`,
    "",
    `**PR:** ${safeInlineText(report.source.title)}`,
    report.source.url ? `**URL:** ${safeInlineText(report.source.url)}` : undefined,
    `**${L.copy("field.priority")}:** ${L.value("priority", report.summary.priority, report.summary.priority.toUpperCase())}`,
    `**${L.copy("field.evidenceCoverage")}:** ${report.summary.evidenceCoverage}%`,
    `**${L.copy("field.confidence")}:** ${Math.round(report.summary.confidence * 100)}%`,
    report.planner ? `**${L.copy("field.policy")}:** ${L.copy("policy.enhancedPlanning")}` : undefined,
    strictContract ? `**${L.copy("field.policy")}:** ${v2Report?.ordinaryRequirementOutcomes ? L.copy("policy.sourceDerived") : L.copy("policy.strictContract")}` : undefined,
    strictContract ? `**${L.copy("field.outcomePolicy")}:** ${L.copy(strictContract.outcomePolicy)}` : undefined,
    ...(strictContract?.guidance.map((message) => `**${L.copy("field.contractGuidance")}:** ${safeInlineText(L.text(message))}`) ?? []),
    strictContract ? `**${L.copy("field.observedEvidence")}:** ${L.copy("contract.observedListed")}` : undefined,
    "",
    `## ${L.copy("heading.summary")}`,
    "",
    safeInlineText(L.text(report.summary.oneLine)),
    ...(ordinaryPrAssessment ? [
      "",
      `## ${ordinaryPrAssessment.heading}`,
      "",
      `- ${L.copy("field.result")}: ${ordinaryPrAssessment.conclusionLabel}`,
      `- ${L.copy("field.source")}: ${ordinaryPrAssessment.sourceLabel}`,
      `- ${ordinaryPrAssessment.countsLabel}`,
      ...ordinaryPrAssessment.reasonLabels.map((reason) => `- ${reason}`)
    ] : []),
    "",
    ...predicateSections(v2Report, "##", L),
    `## ${L.copy("heading.requirementCoverage")}`,
    "",
    ...report.requirements.flatMap((requirement) => {
      const presentation = v2Report ? deriveRequirementPresentationV2(v2Report, requirement.requirementId, L.language) : undefined;
      return [
      `- **${presentation?.outcomeLabel ?? L.text(toRequirementCoverageLabel(requirement.status))}** ${safeInlineText(requirement.requirementText)}`,
      presentation ? `  - ${L.copy("field.outcomeBasis")}: ${presentation.outcomeBasis}` : undefined,
      presentation ? `  - ${L.copy("field.observedEvidence")}: ${presentation.observationLabel}` : undefined,
      requirement.reviewerNote ? `  - ${L.copy("field.evidenceNote")}: ${safeInlineText(L.text(requirement.reviewerNote))}` : undefined,
      requirement.gaps.length > 0 ? `  - ${L.copy("field.gaps")}: ${requirement.gaps.map((gap) => safeInlineText(L.text(gap))).join("; ")}` : undefined,
      ...evidenceLines(requirement.evidenceRefs, evidenceById, "  ", L)
      ];
    }),
    "",
    `## ${L.copy("heading.proofGraph")}`,
    "",
    `- ${L.copy("graph.withImplementation")}: ${report.proofGraph.summary.requirementsWithImplementation}/${report.proofGraph.summary.requirementCount}`,
    `- ${L.copy("graph.withTargetedTests")}: ${report.proofGraph.summary.requirementsWithTargetedTests}/${report.proofGraph.summary.requirementCount}`,
    `- ${L.copy("graph.withExecution")}: ${report.proofGraph.summary.requirementsWithExecution}/${report.proofGraph.summary.requirementCount}`,
    `- ${L.copy("graph.gaps")}: ${report.proofGraph.summary.gapCount}`,
    "",
    ...report.proofGraph.nodes.flatMap((node) => [
      `- **${L.text(toRequirementCoverageLabel(node.status))}** ${safeInlineText(node.requirementText)}`,
      node.firstFiles.length > 0 ? `  - ${L.copy("field.firstFiles")}: ${node.firstFiles.map(safeInlineCode).join(", ")}` : undefined,
      `  - ${L.copy("graph.classes")}: ${L.copy("graph.implementation")} ${node.implementationEvidenceRefs.length}; ${L.copy("graph.targetedTests")} ${node.targetedTestEvidenceRefs.length}; ${L.copy("graph.execution")} ${node.executionEvidenceRefs.length}`,
      node.gapSignals.length > 0
        ? `  - ${L.copy("field.gapSignals")}: ${node.gapSignals.map((gap) => `${L.value("severity", gap.severity, gap.severity)}/${L.code("gapKind", gap.kind)}: ${safeInlineText(L.text(gap.message))}`).join("; ")}`
        : undefined,
      ...evidenceLines(uniqueRefs([
        ...node.implementationEvidenceRefs,
        ...node.targetedTestEvidenceRefs,
        ...node.executionEvidenceRefs,
        ...node.gapSignals.flatMap((gap) => gap.evidenceRefs)
      ]), evidenceById, "  ", L)
    ]),
    "",
    `## ${L.copy("heading.topRisks")}`,
    "",
    ...report.summary.topRisks.map((risk) => `- ${safeInlineText(L.text(risk))}`),
    "",
    `## ${L.copy("heading.scope")}`,
    "",
    report.scope.suspected
      ? [
          ...report.scope.reasons.map((reason) => `- ${safeInlineText(L.text(reason))}`),
          ...provenanceLines(report.scope.provenance, "", {}, L),
          ...evidenceLines(report.scope.evidenceRefs ?? [], evidenceById, "", L)
        ].join("\n")
      : `- ${L.copy("empty.noScopeCluster")}`,
    "",
    `## ${L.copy("heading.testing")}`,
    "",
    ...(checkLines.length ? checkLines : [`- ${L.copy("empty.noChecks")}`]),
    ...report.testing.missingTests.flatMap((item) => [
      `- ${L.copy("testing.missingFor")} ${safeInlineCode(item.path)}: ${safeInlineText(L.text(item.why))}`,
      ...provenanceLines(item.provenance, "  ", {}, L),
      ...evidenceLines(item.evidenceRefs, evidenceById, "  ", L)
    ]),
    "",
    `## ${L.copy("heading.executionEvidence")}`,
    "",
    ...(executionEvidence.length > 0
      ? executionEvidence.map((item) => formatExecutionEvidenceLine(item, { locationLimit: 6 }, L))
      : [`- ${L.copy("empty.noExecution")}`]),
    "",
    `## ${L.copy("heading.verificationPriority")}`,
    "",
    ...report.reviewPriority.flatMap((item) => [
      `- **${L.value("priority", item.priority, item.priority.toUpperCase())}** ${safeInlineCode(item.path)}: ${safeInlineText(L.text(item.reason))}`,
      ...evidenceLines(item.evidenceRefs ?? [], evidenceById, "  ", L)
    ]),
    "",
    `## ${L.copy("heading.reprompt")}`,
    "",
    // The prompt body is pasted into an agent as written.
    "```text",
    safeFencedText(report.reprompt.prompt),
    "```",
    "",
    `## ${L.copy("heading.evidenceIndex")}`,
    "",
    ...report.evidenceIndex.map(
      (item) =>
        `- ${safeInlineCode(item.id)} ${L.copy("key.source")}=${L.code("evidenceKind", item.kind)}; ${L.copy("key.locator")}=${safeInlineText(item.locator ?? item.label)}; ${L.copy("key.confidence")}=${Math.round(item.confidence * 100)}%; ${L.copy("key.text")}=${safeInlineText(L.quoted(item.summary))}`
    ),
    "",
    `## ${L.copy("heading.limitations")}`,
    "",
    ...(report.limitations.length > 0 ? report.limitations.map((item) => `- ${safeInlineText(limitationText(item, L))}`) : [`- ${L.copy("empty.noLimitations")}`])
  ];

  return L.close(lines.filter((line): line is string => typeof line === "string")).join("\n");
}

/** A limitation is either generated text or a stored limitation code. */
function limitationText(value: string, L: ExportText): string {
  if (L.language === "ko" && /^[a-z]+(?:_[a-z]+)+$/.test(value)) {
    const label = reportCodeLabel("purposeLimitation", value, "ko");
    if (label.known) return label.text;
  }
  return L.text(value);
}

function predicateSections(report: VerificationReport | undefined, level: "##" | "###", L: ExportText): string[] {
  const v2 = report && isVerificationReportV2(report) ? report : undefined;
  return [
    ...(v2?.ordinaryDocumentationSummary ? [`${level} ${L.copy("heading.documentationPredicate")}`, "", ...presentOrdinaryDocumentationSummary(v2.ordinaryDocumentationSummary).map(line => `- ${L.text(line)}`), ""] : []),
    ...(v2?.ordinaryStaticSummary ? [`${level} ${L.copy("heading.staticPredicate")}`, "", ...presentOrdinaryStaticSummary(v2.ordinaryStaticSummary).map(line => `- ${L.text(line)}`), ""] : [])
  ];
}

export function reportToGitHubComment(
  report: VerificationReport,
  options: { includeReprompt?: boolean; includeMarker?: boolean } = {}
): string {
  const v2Report = isVerificationReportV2(report) ? report : undefined;
  const ordinaryPrReview = usesPrEvidenceReview(report)
    ? buildPrEvidenceReview(report)
    : undefined;
  if (ordinaryPrReview) {
    return reportToReviewMarkdown(report, ordinaryPrReview, options);
  }

  const evidenceById = new Map(report.evidenceIndex.map((item) => [item.id, item]));
  const executionEvidence = getExecutionEvidenceItems(report.evidenceIndex, 5);
  const strictContract = strictContractPresentation(report);
  const ordinaryPrAssessment = v2Report?.generalPrAssessmentSummary
    ? presentGeneralPrAssessmentSummary(v2Report.generalPrAssessmentSummary)
    : undefined;
  const requirementLines = report.requirements.slice(0, 8).map((requirement) => {
    const presentation = v2Report ? deriveRequirementPresentationV2(v2Report, requirement.requirementId) : undefined;
    const evidence = requirement.evidenceRefs.length > 0
      ? ` Evidence: ${formatEvidenceRefs(requirement.evidenceRefs, evidenceById)}`
      : "";
    const gaps = requirement.gaps.length > 0 ? ` Gap: ${requirement.gaps.map(safeInlineText).join("; ")}` : "";

    const observation = presentation ? ` Observed evidence: ${presentation.observationLabel}.` : "";
    const basis = presentation ? ` Outcome basis: ${presentation.outcomeBasis}.` : "";
    return `- **${presentation?.outcomeLabel ?? toRequirementCoverageLabel(requirement.status)}** ${safeInlineText(requirement.requirementText)}${observation}${basis}${evidence}${gaps}`;
  });
  const riskLines = report.summary.topRisks.slice(0, 1).map((risk) => `- ${safeInlineText(risk)}`);
  const proofGapLines = report.proofGraph.nodes
    .flatMap((node) => node.gapSignals.map((gap) => ({ node, gap })))
    .filter(({ gap }) => gap.severity === "blocker" || gap.severity === "high" || gap.kind === "missing_execution")
    .slice(0, 5)
    .map(({ node, gap }) => {
      const files = node.firstFiles.length > 0 ? ` First files: ${node.firstFiles.map(safeInlineCode).join(", ")}.` : "";
      return `- **${gap.severity.toUpperCase()}** ${safeInlineText(node.requirementText)}: ${safeInlineText(gap.message)}${files}`;
    });
  const priorityLines = report.reviewPriority.slice(0, 5).map(
    (item) =>
      `- **${item.priority.toUpperCase()}** ${safeInlineCode(item.path)}: ${safeInlineText(item.reason)}${formatOptionalEvidence(item.evidenceRefs, evidenceById)}`
  );
  const missingTestLines = report.testing.missingTests.slice(0, 5).map(
    (item) => `- ${safeInlineCode(item.path)}: ${safeInlineText(item.why)}${formatOptionalProvenance(item.provenance)}${formatOptionalEvidence(item.evidenceRefs, evidenceById)}`
  );
  const limitationLines = report.limitations.slice(0, 4).map((limitation) => `- ${safeInlineText(limitation)}`);
  const scopeLines = report.scope.suspected
    ? [
        ...report.scope.reasons.slice(0, 3).map((reason) => `- ${safeInlineText(reason)}`),
        ...provenanceLines(report.scope.provenance, "", { concise: true, limit: 3 }),
        ...(report.scope.evidenceRefs && report.scope.evidenceRefs.length > 0
          ? [`- Evidence: ${formatEvidenceRefs(report.scope.evidenceRefs, evidenceById)}`]
          : [])
      ]
    : ["- No out-of-scope file cluster found from available evidence."];

  const lines = [
    options.includeMarker === false ? undefined : AGENTPROOF_COMMENT_MARKER,
    "## DiffEvidence Evidence Check",
    "",
    `**Priority:** ${report.summary.priority.toUpperCase()} | **Evidence:** ${report.summary.evidenceCoverage}%${report.testing.ciStatus === "unknown" ? "" : ` | **Test/Build:** ${report.testing.ciStatus}`}`,
    report.planner ? "**Policy:** Enhanced planning policy" : undefined,
    strictContract ? `**Policy:** ${v2Report?.ordinaryRequirementOutcomes ? "Source-derived requirement criteria" : "Strict verification contract"}` : undefined,
    strictContract ? `**Outcome policy:** ${EN.copy(strictContract.outcomePolicy)}` : undefined,
    ...(strictContract?.guidance.map((message) => `**Contract guidance:** ${safeInlineText(message)}`) ?? []),
    strictContract ? "**Observed evidence:** implementation, targeted tests, and execution are listed below." : undefined,
    "",
    safeInlineText(report.summary.oneLine),
    ...(ordinaryPrAssessment ? [
      "",
      `### ${ordinaryPrAssessment.heading}`,
      "",
      `- Result: ${ordinaryPrAssessment.conclusionLabel}`,
      `- Source: ${ordinaryPrAssessment.sourceLabel}`,
      `- ${ordinaryPrAssessment.countsLabel}`,
      ...ordinaryPrAssessment.reasonLabels.map((reason) => `- ${reason}`)
    ] : []),
    "",
    ...(v2Report?.ordinaryDocumentationSummary ? ["### Documentation predicate evidence", "", ...presentOrdinaryDocumentationSummary(v2Report.ordinaryDocumentationSummary).map(line => `- ${line}`), ""] : []),
    ...(v2Report?.ordinaryStaticSummary ? ["### Static predicate evidence", "", ...presentOrdinaryStaticSummary(v2Report.ordinaryStaticSummary).map(line => `- ${line}`), ""] : []),
    "### Requirement Coverage",
    "",
    ...(requirementLines.length > 0 ? requirementLines : ["- No requirements were extracted."]),
    "",
    "### Top Risks",
    "",
    ...(riskLines.length > 0 ? riskLines : ["- No major risks detected from available evidence."]),
    "",
    "### Requirement Proof Gaps",
    "",
    ...(proofGapLines.length > 0 ? proofGapLines : ["- No high-priority requirement proof gaps found from available evidence."]),
    "",
    "### Scope",
    "",
    ...scopeLines,
    "",
    "### Verification Priority",
    "",
    ...(priorityLines.length > 0 ? priorityLines : ["- No priority files detected."]),
    "",
    "### Testing",
    "",
    ...observedCheckResults(report.testing).filter((item) => item.label !== "CI").map((item) => `- ${item.label}: ${item.status}`),
    ...(missingTestLines.length > 0 ? missingTestLines : ["- No missing test evidence detected."]),
    "",
    "### Execution Evidence",
    "",
    ...(executionEvidence.length > 0
      ? executionEvidence.map((item) => formatExecutionEvidenceLine(item, { locationLimit: 2, compactLocations: true }))
      : ["- No test/build check or log evidence was available."]),
    ...(limitationLines.length > 0
      ? [
          "",
          "### Evidence Limits",
          "",
          ...limitationLines
        ]
      : []),
    ...(options.includeReprompt
      ? [
          "",
          "<details>",
          "<summary>Agent re-prompt</summary>",
          "",
          "```text",
          safeFencedText(report.reprompt.prompt),
          "```",
          "",
          "</details>"
        ]
      : [])
  ].filter((line): line is string => typeof line === "string");

  return truncateComment(neutralizeGitHubMentions(lines.join("\n")));
}

function reportToReviewMarkdown(
  report: VerificationReport,
  review: PrEvidenceReview,
  options: { includeMarker?: boolean; full?: boolean },
  L: ExportText = EN
): string {
  const executionEvidence = getExecutionEvidenceItems(report.evidenceIndex, 5);
  // Owner copy/download includes tenant prose; automatic GitHub comments keep their existing safe projection.
  if (options.full && review.purposeReview) {
    const t = reportCopy(review.purposeReview.locale), checks = observedCheckResults(report.testing);
    return neutralizeGitHubMentions(L.close([
      `# ${L.copy("title.reportLower")}`, '',
      `**PR:** ${safeInlineText(report.source.title)}`, '',
      formatPurposeReview(review.purposeReview, {format: 'markdown', part:'main', limitations:review.purpose?.limitations, referenceUrl: ref => purposeReferenceUrl(review, ref)}), '',
      '### ' + t.executionRecords, '',
      ...checks.map(item => `- ${item.label} ${t.checkState[item.status]}`),
      ...executionEvidence.map(item => formatExecutionEvidenceLine(item, {locationLimit: 6}, L)),
      ...(!checks.length && !executionEvidence.length ? ['- ' + t.noChecks] : []), '',
      formatPurposeReview(review.purposeReview,{format:'markdown',part:'details',referenceUrl:ref=>purposeReferenceUrl(review,ref)})
    ]).join('\n'));
  }

  const itemLines = (items: PrEvidenceReviewItem[]) => items.map((item) => {
    const url = item.url && redactSecrets(item.url) === item.url
      ? item.url.replace(/\(/g, "%28").replace(/\)/g, "%29")
      : undefined;
    const relation = item.relation === "candidate" ? "Candidate link" : item.relation === "verified" ? "Verified relation" : item.relation === "observed" ? "Observed evidence" : "Collected change";
    return `- **${L.value("itemKind", item.kind, item.kind.toUpperCase())}** ${safeInlineCode(item.label)} — ${L.value("relation", item.relation === "candidate" || item.relation === "verified" || item.relation === "observed" ? item.relation : "collected", relation)}${item.candidateBasis ? ` — ${L.text(item.candidateBasis)}` : ""}${url ? ` [${L.copy("link.openEvidence")}](${url})` : ""}${item.executionMeaning ? ` — ${safeInlineText(L.text(item.executionMeaning))}` : ""}`;
  });
  const changeLines = itemLines(review.changes);
  const priorityLines = report.reviewPriority.slice(0, 5).map(
    (item) => `- **${L.value("priority", item.priority, item.priority.toUpperCase())}** ${safeInlineCode(item.path)}: ${safeInlineText(L.text(item.reason))}`
  );
  const limitationLines = report.limitations
    .filter((item) => !isPurposeOnlyLimitation(item))
    .slice(0, 4)
    .map((item) => `- ${safeInlineText(limitationText(item, L))}`);
  const lines = [
    options.includeMarker === false ? undefined : AGENTPROOF_COMMENT_MARKER,
    options.full ? `# ${L.copy("title.report")}` : "## DiffEvidence Evidence Check",
    "",
    `**PR:** ${safeInlineText(report.source.title)}`,
    report.source.url ? `**URL:** ${safeInlineText(report.source.url)}` : undefined,
    ...(report.testing.ciStatus === "unknown" ? [] : [`**${L.copy("field.testBuild")}:** ${L.status(report.testing.ciStatus)}`]),
    "",
    `### ${L.copy("heading.prReview")}`,
    "",
    ...(review.source ? [`${L.copy("field.source")}: ${L.text(review.source.label)}`, ""] : []),
    ...(review.sourceLinks ?? []).map(link=>`[${L.copy("link.open").replace("{label}", L.text(link.label))}](${link.url})`),
    ...(review.retrievalNote ? [safeInlineText(L.text(review.retrievalNote)), ""] : []),
    ...review.objectives.flatMap((objective) => [
      `#### ${safeInlineText(objective.text)}`,
      "",
      ...(objective.sourceRefs ? [`${L.copy("field.sourceOffsets")}: ${objective.sourceRefs.map(r=>`${r.sourceId ? r.sourceId+" " : ""}${r.start}–${r.end}`).join(", ")} (${L.copy("value.redactedSource")})`] : []),
      ...(objective.facets ?? []).map(f=>`- ${L.value("facet", f.kind, f.kind)} · ${L.copy("key.source")} ${f.sourceRef.start}–${f.sourceRef.end}`),
      ...(objective.goalContext ?? []).map(line => L.text(line)),
      ...(objective.firstInspection ? [`**${L.copy("heading.inspectFirst")}**`, ...itemLines([objective.firstInspection]), L.text(objective.firstInspection.whyInspect ?? ""), L.text(objective.firstInspection.reviewQuestion ?? ""), L.text(objective.firstInspection.uncertainty ?? "")] : []),
      ...(objective.moreContext ? [`**${L.copy("heading.inspectFirst")}**`, ...itemLines(objective.code.slice(0,1)), `**${L.copy("heading.moreContext")}**`, ...itemLines(objective.moreContext), `**${L.copy("heading.tests")}**`, ...itemLines(objective.tests), `**${L.copy("heading.execution")}**`, ...itemLines(objective.execution)] : itemLines([...objective.code, ...objective.tests, ...objective.execution])),
      `${L.copy("field.nextToInspect")}: ${safeInlineText(L.text(objective.nextInspection))}`,
      ""
    ]),
    ...(review.mode === "change_summary" || changeLines.length ? [
      review.mode === "change_summary" ? `### ${L.copy("heading.collectedChangesTitle")}` : `### ${L.copy("heading.otherChanges")}`,
      "",
      ...(changeLines.length > 0 ? changeLines : [`- ${L.copy("empty.noChanges")}`])
    ] : []),
    ...(review.mode === "change_summary" ? [`${L.copy("field.nextToInspect")}: ${safeInlineText(L.text(review.nextInspection))}`] : []),
    "",
    ...predicateSections(report, "###", L),
    `### ${L.copy("heading.verificationPriority")}`,
    "",
    ...(priorityLines.length > 0 ? priorityLines : [`- ${L.copy("empty.noPriority")}`]),
    "",
    `### ${L.copy("heading.executionEvidence")}`,
    "",
    ...(executionEvidence.length > 0
      ? executionEvidence.map((item) => formatExecutionEvidenceLine(item, { locationLimit: 2, compactLocations: true }, L))
      : [`- ${L.copy("empty.noExecution")}`]),
    ...(limitationLines.length > 0
      ? ["", `### ${L.copy("heading.evidenceLimits")}`, "", ...limitationLines]
      : [])
  ].filter((line): line is string => typeof line === "string");

  return options.full ? neutralizeGitHubMentions(L.close(lines).join("\n")) : truncateComment(neutralizeGitHubMentions(lines.join("\n")));
}

function isPurposeOnlyLimitation(value: string): boolean {
  return value.startsWith("No original task text was provided and no single valid linked issue was available");
}

function strictContractPresentation(report: VerificationReport): { outcomePolicy: ReportExportCode; guidance: string[] } | undefined {
  if (isVerificationReportV2(report) && report.ordinaryRequirementOutcomes) return { outcomePolicy: "outcome.ordinary", guidance: [] };
  const candidate = report as VerificationReport & {
    reportSchemaVersion?: string;
    verificationContract?: { state?: unknown; gaps?: unknown };
  };
  if (candidate.reportSchemaVersion !== "verification-report.v2" || !candidate.verificationContract) return undefined;
  const guidance = Array.isArray(candidate.verificationContract.gaps)
    ? candidate.verificationContract.gaps.flatMap((gap) => {
      if (!gap || typeof gap !== "object" || typeof (gap as { message?: unknown }).message !== "string") return [];
      return [(gap as { message: string }).message];
    })
    : [];
  if (candidate.verificationContract.state === "absent") return { outcomePolicy: "outcome.absent", guidance };
  if (candidate.verificationContract.state === "invalid") return { outcomePolicy: "outcome.invalid", guidance };
  if (candidate.verificationContract.state === "author_claim") return { outcomePolicy: "outcome.authorClaim", guidance };
  return { outcomePolicy: "outcome.authoritative", guidance };
}

function formatExecutionEvidenceLine(
  item: ReturnType<typeof getExecutionEvidenceItems>[number],
  options: { locationLimit?: number; compactLocations?: boolean } = {},
  L: ExportText = EN
): string {
  const locator = item.locator ?? item.label;
  const confidence = `${Math.round(item.confidence * 100)}%`;
  const status = item.status.toUpperCase();
  const baseLine = `- **${L.value("status", status, status)}** ${safeInlineCode(item.id)} ${L.code("evidenceKind", item.kind)} ${safeInlineCode(locator)} (${confidence}): ${safeInlineText(L.quoted(item.displaySummary))}`;
  const locations = formatFailureLocations(item.failureLocations, options.locationLimit ?? 5, options.compactLocations, L);

  return locations ? `${baseLine}\n  - ${L.copy("field.failureLocations")}: ${locations}` : baseLine;
}

function evidenceLines(
  refs: string[] | undefined,
  evidenceById: Map<string, VerificationReport["evidenceIndex"][number]>,
  indent = "",
  L: ExportText = EN
): string[] {
  if (!refs || refs.length === 0) return [];

  return refs.map((ref) => `${indent}- ${L.copy("field.evidence")}: ${formatEvidenceRef(ref, evidenceById, {}, L)}`);
}

function provenanceLines(
  provenance: VerificationReport["testing"]["missingTests"][number]["provenance"] | VerificationReport["scope"]["provenance"],
  indent = "",
  options: { concise?: boolean; limit?: number } = {},
  L: ExportText = EN
): string[] {
  if (!provenance || provenance.length === 0) return [];

  return provenance.slice(0, options.limit ?? 5).map((item) => {
    const locator = item.locator ?? L.copy("empty.locationNotRecorded");
    const confidence = `${Math.round(item.confidence * 100)}%`;

    if (options.concise) {
      return `${indent}- ${L.copy("field.provenance")}: ${L.code("evidenceKind", item.sourceType)} ${safeInlineCode(locator)} ${confidence}`;
    }

    return `${indent}- ${L.copy("field.provenance")}: ${safeInlineText(item.evidenceRef)} ${L.copy("key.source")}=${L.code("evidenceKind", item.sourceType)}; ${L.copy("key.locator")}=${safeInlineText(locator)}; ${L.copy("key.confidence")}=${confidence}; ${L.copy("key.text")}=${safeInlineText(L.quoted(item.evidenceText))}`;
  });
}

function formatOptionalProvenance(
  provenance: VerificationReport["testing"]["missingTests"][number]["provenance"]
): string {
  if (!provenance || provenance.length === 0) return "";

  const shown = provenance.slice(0, 2).map((item) => {
    const locator = item.locator ?? "location not recorded";
    return `${item.sourceType} ${safeInlineText(locator)} ${Math.round(item.confidence * 100)}%`;
  });

  return ` Provenance: ${shown.join("; ")}`;
}

function formatOptionalEvidence(
  refs: string[] | undefined,
  evidenceById: Map<string, VerificationReport["evidenceIndex"][number]>
): string {
  return refs && refs.length > 0 ? ` Evidence: ${formatEvidenceRefs(refs, evidenceById)}` : "";
}

function formatEvidenceRefs(
  refs: string[],
  evidenceById: Map<string, VerificationReport["evidenceIndex"][number]>
): string {
  return refs.map((ref) => formatEvidenceRef(ref, evidenceById, { concise: true })).join("; ");
}

function uniqueRefs(refs: string[]): string[] {
  return Array.from(new Set(refs));
}

function formatEvidenceRef(
  ref: string,
  evidenceById: Map<string, VerificationReport["evidenceIndex"][number]>,
  options: { concise?: boolean } = {},
  L: ExportText = EN
): string {
  const evidence = evidenceById.get(ref);

  if (!evidence) {
    return `${safeInlineText(ref)} (${L.copy("empty.missingEvidenceItem")})`;
  }

  const locator = evidence.locator ?? evidence.label;
  const confidence = `${Math.round(evidence.confidence * 100)}%`;
  const executionStatus = evidence.kind === "check" || evidence.kind === "log"
    ? ` ${L.status(statusFromEvidenceSummary(evidence.summary))}`
    : "";

  if (options.concise) {
    return `${safeInlineText(ref)} ${L.code("evidenceKind", evidence.kind)}${executionStatus} ${safeInlineText(locator)} ${confidence}`;
  }

  return `${safeInlineText(ref)} ${L.copy("key.source")}=${L.code("evidenceKind", evidence.kind)}; ${L.copy("key.locator")}=${safeInlineText(locator)}; ${L.copy("key.confidence")}=${confidence}; ${L.copy("key.text")}=${safeInlineText(L.quoted(evidence.summary))}`;
}

function formatFailureLocations(
  locations: ReturnType<typeof getExecutionEvidenceItems>[number]["failureLocations"],
  limit: number,
  compact = false,
  L: ExportText = EN
): string {
  if (locations.length === 0) {
    return "";
  }

  const shown = locations.slice(0, limit).map((location) => {
    const locator = location.line ? `${location.path}:${location.line}` : location.path;
    return compact ? safeInlineCode(locator) : safeInlineCode(`${location.level} at ${locator}`);
  });
  const hiddenCount = Math.max(0, locations.length - shown.length);

  return hiddenCount > 0 ? `${shown.join(", ")}, ${L.copy("value.more").replace("{n}", String(hiddenCount))}` : shown.join(", ");
}

export function neutralizeGitHubMentions(value: string): string {
  return value.replace(/@(?=[a-z0-9][a-z0-9-]{0,38}\b)/gi, "@\u200B");
}

function safeInlineText(value: string): string {
  return safeMarkdownBlock(value).replace(/\s*\n+\s*/g, " / ");
}

function safeInlineCode(value: string): string {
  return `\`${safeInlineText(value).replace(/`/g, "'")}\``;
}

function safeFencedText(value: string): string {
  return safeMarkdownBlock(value);
}

function safeMarkdownBlock(value: string): string {
  return neutralizeGitHubMentions(redactSecrets(value))
    .replace(/\r\n/g, "\n")
    .replace(/```/g, "`\u200B``")
    .replace(/<!--/g, "&lt;!--")
    .replace(/-->/g, "--&gt;")
    .replace(/<\/?details[^>]*>/gi, escapeHtmlTag)
    .replace(/<\/?script[^>]*>/gi, escapeHtmlTag)
    .replace(/\]\s*\(/g, "]\u200B(");
}

function escapeHtmlTag(value: string): string {
  return value.replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function truncateComment(value: string): string {
  if (value.length <= MAX_GITHUB_COMMENT_LENGTH) {
    return value;
  }

  return `${value.slice(0, MAX_GITHUB_COMMENT_LENGTH - 80)}\n\n_Comment truncated by DiffEvidence for safety._`;
}
