import { reportCopy } from '@/components/report-copy';
import { formatPurposeReview } from './shared-report-copy';
import {isPurposeReview,isPurposeReviewForSummary} from './purpose-summary';
import {purposeReferenceUrl} from './pr-evidence-review';
import { buildDashboardPrEvidenceReview } from "./pr-evidence-review";
import { redactSecrets } from "./redact";
import { copyOrdinaryDocumentationSummary, presentOrdinaryDocumentationSummary } from "./general-pr-documentation-presentation";
import { copyOrdinaryStaticSummary, presentOrdinaryStaticSummary } from "./general-pr-static-types-presentation";
import { observedCheckResults, toQuickSummary, type DashboardReportDetail } from "./github-dashboard-view-model";
import { toDashboardRequirementViewModels } from "./dashboard-requirement-view-model";
import { presentGeneralPrAssessmentSummary } from "./general-pr-assessment-presentation";
import { deriveRequirementPresentationV2, isVerificationReportV2 } from "./requirement-presentation-v2";
import { reportDisplayLanguage } from "./report-display-language";
import { exportText, type ExportText, type ReportExportCode } from "./report-export-copy";

const EXPORT_SCHEMA_VERSION = "agentproof.dashboard-report-export.v1";

type DashboardExportDetail = DashboardReportDetail & { repositoryFullName?: string };

/**
 * Creates a client-side copy payload from the already tenant-authorized report
 * detail. This is an allowlist, not a serialization of the stored report.
 */
export function dashboardReportToJson(detail: DashboardExportDetail): string {
  assertCopyEligible(detail);
  return JSON.stringify(toDashboardReportExport(detail), null, 2);
}

export function dashboardReportToMarkdown(detail: DashboardExportDetail): string {
  if(isPurposeReview(detail.report?.purposeReview)){assertCopyEligible(detail);return selectedReportToText(detail, '', 'markdown');}
  assertCopyEligible(detail);
  // The copy reads in the report's own language; English output is unchanged. JSON export stays as is.
  const L = exportText(reportDisplayLanguage(detail.report));
  const exported = toDashboardReportExport(detail);
  const review = buildDashboardPrEvidenceReview(detail);
  const unavailable = L.copy("value.unavailable");
  const checks = observedCheckResults(detail.report?.testing).map((item) => `- ${item.label}: ${L.status(item.status)}`);
  const predicates = [
    ...(detail.report?.ordinaryDocumentationSummary ? [`## ${L.copy("heading.documentationPredicate")}`, "", ...presentOrdinaryDocumentationSummary(detail.report.ordinaryDocumentationSummary).map(line => `- ${L.text(line)}`), ""] : []),
    ...(detail.report?.ordinaryStaticSummary ? [`## ${L.copy("heading.staticPredicate")}`, "", ...presentOrdinaryStaticSummary(detail.report.ordinaryStaticSummary).map(line => `- ${L.text(line)}`), ""] : [])
  ];
  if (review) {
    const items = (values: typeof review.changes) => values.map((item) => {
      const url = item.url && redactSecrets(item.url) === item.url ? item.url.replace(/\(/g, "%28").replace(/\)/g, "%29") : undefined;
      const label = redactSecrets(item.label).replace(/`/g, "'").replace(/\n/g, " ");
      const relation = item.relation === "candidate" ? "Candidate link" : item.relation === "observed" ? "Observed evidence" : item.relation === "verified" ? "Verified relation" : "Collected change";
      return `- **${L.value("itemKind", item.kind, item.kind.toUpperCase())}** \`${label}\` — ${L.value("relation", item.relation === "candidate" || item.relation === "observed" || item.relation === "verified" ? item.relation : "collected", relation)}${item.candidateBasis ? ` — ${L.text(item.candidateBasis)}` : ""}${url ? ` [${L.copy("link.openEvidence")}](${url})` : ""}${item.executionMeaning ? ` — ${redactSecrets(L.text(item.executionMeaning))}` : ""}`;
    });
    return L.close([
      `# ${L.copy("title.reportLower")}`, "",
      `**${L.copy("field.repository")}:** ${exported.repository === "Unavailable" ? unavailable : exported.repository}`,
      `**PR:** #${exported.pull_request.number ?? unavailable}`,
      `**${L.copy("field.headSha")}:** ${exported.pull_request.head_sha ?? unavailable}`, "",
      `## ${L.copy("heading.prReview")}`, "",
      ...(detail.report && isVerificationReportV2(detail.report) && detail.report.authenticity?.trust === "portable_unverified"
        ? [`${L.copy("field.evidenceVisibility")}: ${L.copy("line.portableVisibility")}`, `${L.copy("field.evidenceIds")}: ${L.copy("value.omitted")}`, ""] : []),
      ...(review.source ? [`${L.copy("field.source")}: ${L.text(review.source.label)}`, ""] : []),
    ...(review.sourceLinks ?? []).map(link=>`[${L.copy("link.open").replace("{label}", L.text(link.label))}](${link.url})`),
    ...(review.retrievalNote ? [redactSecrets(L.text(review.retrievalNote)), ""] : []),
      ...review.objectives.flatMap((objective) => [
        `### ${redactSecrets(objective.text).replace(/\n/g, " ")}`, "",
      ...(objective.sourceRefs ? [`${L.copy("field.sourceOffsets")}: ${objective.sourceRefs.map(r=>`${r.sourceId ? r.sourceId+" " : ""}${r.start}–${r.end}`).join(", ")} (${L.copy("value.redactedSource")})`] : []),
      ...(objective.facets ?? []).map(f=>`- ${L.value("facet", f.kind, f.kind)} · ${L.copy("key.source")} ${f.sourceRef.start}–${f.sourceRef.end}`),
      ...(objective.goalContext ?? []).map(line => L.text(line)),
      ...(objective.firstInspection ? [`**${L.copy("heading.inspectFirst")}**`, ...items([objective.firstInspection]), L.text(objective.firstInspection.whyInspect ?? ""), L.text(objective.firstInspection.reviewQuestion ?? ""), L.text(objective.firstInspection.uncertainty ?? "")] : []),
      ...(objective.moreContext ? [`**${L.copy("heading.inspectFirst")}**`, ...items(objective.code.slice(0,1)), `**${L.copy("heading.moreContext")}**`, ...items(objective.moreContext), `**${L.copy("heading.tests")}**`, ...items(objective.tests), `**${L.copy("heading.execution")}**`, ...items(objective.execution)] : items([...objective.code, ...objective.tests, ...objective.execution])),
        `${L.copy("field.nextToInspect")}: ${redactSecrets(L.text(objective.nextInspection))}`, ""
      ]),
      ...(review.mode === "change_summary" || review.changes.length ? [
        review.mode === "change_summary" ? `## ${L.copy("heading.collectedChanges")}` : `## ${L.copy("heading.otherChanges")}`, "",
        ...items(review.changes), ""
      ] : []),
      ...(review.mode === "change_summary" ? [`${L.copy("field.nextToInspect")}: ${redactSecrets(L.text(review.nextInspection))}`, ""] : []),
      ...predicates,
      `## ${L.copy("heading.checks")}`, "", ...(checks.length ? checks : [`- ${L.copy("empty.noChecks")}`])
    ]).join("\n");
  }

  const requirementCards = toDashboardRequirementViewModels({
    report: detail.report,
    requirements: detail.report?.requirements,
    semantic: detail.report?.semantic,
    semanticAnalysis: detail.report?.semanticAnalysis,
    verificationContract: detail.report?.verificationContract
  });
  const locationsByEvidenceId = new Map(exported.evidence_locations.map((item) => [item.id, item.safe_location]));
  const contractGuidance = verificationContractGuidance(detail.report?.verificationContract?.state);
  const ordinaryPrAssessment = detail.report?.generalPrAssessmentSummary
    ? presentGeneralPrAssessmentSummary(detail.report.generalPrAssessmentSummary, L.language)
    : undefined;
  const lines = [
    `# ${L.copy("title.reportLower")}`,
    "",
    `**${L.copy("field.repository")}:** ${exported.repository === "Unavailable" ? unavailable : exported.repository}`,
    `**PR:** #${exported.pull_request.number ?? unavailable}`,
    `**${L.copy("field.headSha")}:** ${exported.pull_request.head_sha ?? unavailable}`,
    `**${L.copy("field.analyzed")}:** ${exported.pull_request.analyzed_at ?? unavailable}`,
    ...(exported.pull_request.evidence_captured_at ? [`**${L.copy("field.evidenceCaptured")}:** ${exported.pull_request.evidence_captured_at}`] : []),
    `**${L.copy("field.state")}:** ${L.value("freshness", exported.pull_request.state, exported.pull_request.state)}`,
    `**${L.copy("field.priority")}:** ${exported.pull_request.priority ? L.value("priority", exported.pull_request.priority, exported.pull_request.priority) : unavailable}`,
    `**${L.copy("field.analysisContext")}:** ${L.value("analysis", exported.analysis_context, readableAnalysisContext(exported.analysis_context))}`,
    ...(exported.planning_policy ? [`**${L.copy("field.policy")}:** ${L.copy("policy.enhancedPlanning")}`] : []),
    ...(exported.verification_policy ? [`**${L.copy("field.policy")}:** ${L.copy("policy.strictContract")}`] : []),
    ...(detail.report?.verificationContract ? [`**${L.copy("field.outcomePolicy")}:** ${L.copy(verificationOutcomeCode(detail.report.verificationContract.state))}`] : []),
    ...(contractGuidance ? [`**${L.copy("field.contractGuidance")}:** ${L.copy(contractGuidance)}`] : []),
    ...(ordinaryPrAssessment ? [
      "",
      `## ${L.copy("heading.ordinaryAssessment")}`,
      "",
      `- ${L.copy("field.result")}: ${ordinaryPrAssessment.conclusionLabel}`,
      `- ${L.copy("field.source")}: ${ordinaryPrAssessment.sourceLabel}`,
      `- ${ordinaryPrAssessment.countsLabel}`,
      ...ordinaryPrAssessment.reasonLabels.map((reason) => `- ${reason}`)
    ] : []),
    "",
    ...predicates,
    `## ${L.copy("heading.requirements")}`,
    "",
    ...(requirementCards.length > 0
      ? requirementCards.flatMap((item, index) => conciseRequirementMarkdown(
        item,
        locationsByEvidenceId,
        index === 0 ? exported.priority_files[0]?.safe_location : undefined,
        L
      ))
      : [`- ${L.copy("empty.noRequirement")}`]),
    "",
    `## ${L.copy("heading.checks")}`,
    "",
    ...(checks.length ? checks : [`- ${L.copy("empty.noChecks")}`]),
    ""
  ];

  return L.close(lines).join("\n");
}

/** Copies only reviewer-facing fields of the selected version; never loads or serializes its payload.
 * summaryText comes only from the rendered ReportTopSummary, not the page or code viewer.
 */
export function selectedReportToText(detail: DashboardExportDetail, summaryText = "", format: 'text' | 'markdown' = 'text'): string {
  const report = detail.report;
  const review = buildDashboardPrEvidenceReview(detail);
  const purpose = isPurposeReview(report?.purposeReview)?report.purposeReview:undefined;
  const t = reportCopy(purpose?.locale);
  // The report's own language (the purpose review's locale when present).
  const L = exportText(reportDisplayLanguage(report));
  const lines = [
    `${format === 'markdown' ? '# ' : ''}${L.copy("title.reportLower")}${detail.pullRequestNumber ? ` · PR #${detail.pullRequestNumber}` : ""}`,
    ...(detail.repositoryFullName ? [detail.repositoryFullName] : []),
    ...(!purpose && detail.headSha ? [`${L.copy("field.head")}: ${detail.headSha}`] : []),
    ...(detail.createdAt ? [`${purpose?.locale === "ko" ? "분석" : L.copy("field.analyzed")}: ${detail.createdAt}`] : []),
    L.value("freshness", toQuickSummary(detail).freshness, toQuickSummary(detail).freshness),
    ...(!isPurposeReview(report?.purposeReview) && summaryText.trim() ? [summaryText.trim()] : [])
  ];
  if (purpose?.clauses.length) {
    lines.push('', formatPurposeReview(purpose, {format, part:'main', limitations:report?.purposeAssessmentSummary?.limitations, referenceUrl: ref => review ? purposeReferenceUrl(review, ref) : undefined}), '');
  } else if (review?.purpose?.flow === "explore_final_v1") {
    lines.push(L.copy("line.savedSummaryOnly"));
  }
  if (review) {
    const locations = (items: typeof review.changes) => items.map(item =>
      `${item.kind === "code" ? L.copy("field.code") : item.kind === "test" ? L.copy("field.tests") : L.copy("field.execution")}: ${item.label}${item.line ? ` · ${L.language === "ko" ? `${item.line}번째 ${L.copy("word.line")}` : `${L.copy("word.line")} ${item.line}`}` : ""}${item.executionMeaning ? ` · ${L.text(item.executionMeaning)}` : ""}`);
    for (const objective of purpose?[]:review.objectives) {
      lines.push(objective.text, ...locations([...(objective.firstInspection ? [objective.firstInspection] : []), ...objective.code, ...objective.tests, ...objective.execution, ...(objective.moreContext ?? [])]), L.text(objective.nextInspection));
    }
    if (!purpose && review.changes.length) lines.push(L.copy("heading.collectedChanges"), ...locations(review.changes));
    if (!purpose&&review.mode === "change_summary") lines.push(L.text(review.nextInspection));
  } else {
    for (const item of toDashboardRequirementViewModels({ report, requirements: report?.requirements, semantic: report?.semantic, semanticAnalysis: report?.semanticAnalysis, verificationContract: report?.verificationContract })) {
      lines.push(item.objectiveText ?? `${L.copy("word.requirement")} ${item.requirementId}`, L.text(item.coverageLabel), L.text(item.explanation.text));
      if (item.primaryGap) lines.push(L.text(item.primaryGap));
    }
    for (const item of report?.evidenceIndex ?? []) {
      if (item.locator) lines.push(item.locator);
    }
  }
  const checks = observedCheckResults(report?.testing);
  if(purpose)lines.push('',(format==='markdown'?'### ':'')+t.executionRecords);
  lines.push(...checks.map(item => `${item.label} ${purpose ? t.checkState[item.status] : L.status(item.status)}`));
  if (purpose && !checks.length) lines.push(t.noChecks);
  if(purpose)lines.push('',formatPurposeReview(purpose,{format,part:'details',referenceUrl:ref=>review?purposeReferenceUrl(review,ref):undefined}));
  if (!purpose) lines.push(L.copy("line.evidenceOnly"));
  return redactSecrets(L.close(lines).join("\n"));
}

export function dashboardReportsToMarkdown(details: DashboardExportDetail[]): string {
  details.forEach(assertCopyEligible);
  const ordered = [...details].sort((left, right) => (right.createdAt ?? "").localeCompare(left.createdAt ?? ""));
  if (ordered.length === 0) return "";
  // The header is Korean only when every report is; each report keeps its own language.
  const L = exportText(ordered.every(detail => reportDisplayLanguage(detail.report) === "ko") ? "ko" : "en");
  const repository = safeText(ordered[0]?.repositoryFullName) ?? L.copy("value.unavailable");
  return [
    `# ${L.copy("title.repositoryReports")}`,
    "",
    `**${L.copy("field.repository")}:** ${repository}`,
    `**${L.copy("field.reports")}:** ${ordered.length}`,
    `**${L.copy("field.scope")}:** ${L.copy("value.currentSavedReports")}`,
    "",
    ...ordered.flatMap((detail, index) => [
      ...(index > 0 ? ["---", ""] : []),
      dashboardReportToMarkdown(detail),
      ""
    ])
  ].join("\n").trimEnd();
}

function conciseRequirementMarkdown(
  item: ReturnType<typeof toDashboardRequirementViewModels>[number],
  locationsByEvidenceId: Map<string, string | null>,
  fallbackInspectFirst: string | undefined,
  L: ExportText
): string[] {
  const references = [...new Set([...item.evidenceRefs, ...item.semanticEvidenceIds])];
  const locations = references
    .map((id) => locationsByEvidenceId.get(id))
    .filter((value): value is string => Boolean(value));
  const inspectFirst = item.nextAction ? undefined : item.inspectFirst ?? fallbackInspectFirst;
  const omitted = item.evidenceVisibility === "omitted_for_summary" ? L.copy("value.omitted") : L.copy("value.unavailable");
  return [
    `- **${item.objectiveText ?? `${L.copy("word.requirement")} ${item.requirementId}`}**`,
    `  - ${coverageHeading(item.coverageHeading, L)}: ${L.text(item.coverageLabel)}`,
    ...(item.outcomeLabel && item.outcomeMeaning ? [`  - ${L.copy("field.requirementOutcome")}: ${L.text(item.outcomeLabel)}`, `  - ${L.copy("field.outcomeBasis")}: ${L.text(item.outcomeMeaning)}`] : []),
    ...(item.sourceAuthorityLabel ? [`  - ${L.copy("field.requirementSource")}: ${L.text(item.sourceAuthorityLabel)}`] : []),
    ...(item.sourceAuthorityMeaning ? [`  - ${L.copy("field.sourceAuthority")}: ${L.text(item.sourceAuthorityMeaning)}`] : []),
    ...(item.evidenceVisibility === "omitted_for_summary" && item.evidenceVisibilityLabel
      ? [`  - ${L.copy("field.evidenceVisibility")}: ${L.text(item.evidenceVisibilityLabel)}`]
      : []),
    `  - ${L.copy("field.evidenceShows")}: ${L.text(item.explanation.text)}`,
    ...(item.primaryGap ? [`  - ${L.copy("field.keyGap")}: ${L.text(item.primaryGap)}`] : []),
    ...(item.nextAction ? [`  - ${L.copy("field.next")}: ${L.text(item.nextAction)}`] : []),
    ...(inspectFirst ? [`  - ${L.copy("heading.inspectFirst")}: ${inspectFirst}`] : []),
    "",
    "  <details>",
    `  <summary>${L.copy("heading.evidenceDetails")}</summary>`,
    "",
    `  ${L.copy("field.requirementId")}: ${item.requirementId}`,
    `  ${L.copy("field.evidenceIds")}: ${references.join(", ") || omitted}`,
    `  ${L.copy("field.locations")}: ${locations.join(", ") || omitted}`,
    "",
    "  </details>"
  ];
}

/** The card's coverage heading is one of two fixed labels; anything else is shown as written. */
function coverageHeading(value: string | undefined, L: ExportText): string {
  if (value === undefined || value === "Evidence coverage") return L.copy("field.evidenceCoverageHeading");
  if (value === "Observed evidence") return L.copy("field.observedEvidence");
  return L.text(value);
}

function readableAnalysisContext(value: "linked_issue" | "unlinked_pr" | "provided_requirement"): string {
  if (value === "linked_issue") return "Linked Issue";
  if (value === "unlinked_pr") return "PR objectives";
  return "Provided requirement";
}

function toDashboardReportExport(detail: DashboardExportDetail) {
  const report = detail.report;
  const semantic = report?.semantic;
  const v2Report = report && isVerificationReportV2(report) ? report : undefined;
  return {
    schema_version: EXPORT_SCHEMA_VERSION,
    ...(isPurposeReview(report?.purposeReview)?{purposeReview:structuredClone(report.purposeReview),purposeVerdictNotice:reportCopy(report.purposeReview.locale).verdictEvidenceNotice}:{}),
    ...(isPurposeReviewForSummary(report?.purposeReview,report?.purposeAssessmentSummary)?{purposeLimitations:[...report!.purposeAssessmentSummary!.limitations]}:{}),
    ...(report?.reviewCandidates ? { review_candidates: structuredClone(report.reviewCandidates) } : {}),
    repository: safeText(detail.repositoryFullName) ?? "Unavailable",
    pull_request: {
      number: detail.pullRequestNumber ?? null,
      head_sha: safeText(detail.headSha),
      analyzed_at: safeText(detail.createdAt),
      evidence_captured_at: safeText(detail.evidenceCapturedAt) ?? null,
      priority: safeText(detail.priority),
      state: "CURRENT"
    },
    analysis_context: detail.analysisContext ?? "provided_requirement",
    ...(report?.planner ? { planning_policy: "Enhanced planning policy" } : {}),
    ...(report?.verificationContract ? {
      verification_policy: "Strict verification contract",
      verification_outcome_note: verificationOutcomeNote(report.verificationContract.state)
    } : {}),
    ...(report?.ordinaryDocumentationSummary ? { documentation_predicates: copyOrdinaryDocumentationSummary(report.ordinaryDocumentationSummary) } : {}),
    ...(report?.ordinaryStaticSummary ? { static_predicates: copyOrdinaryStaticSummary(report.ordinaryStaticSummary) } : {}),
    ...(report?.generalPrAssessmentSummary ? {
      ordinary_pr_assessment: {
        version: report.generalPrAssessmentSummary.version,
        mode: report.generalPrAssessmentSummary.mode,
        conclusion: report.generalPrAssessmentSummary.overallConclusion,
        source_state: report.generalPrAssessmentSummary.sourceState,
        counts: { ...report.generalPrAssessmentSummary.counts },
        reason_codes: [...report.generalPrAssessmentSummary.reasonCodes],
        ...(report.generalPrAssessmentSummary.observations ? { observations: {
          version: report.generalPrAssessmentSummary.observations.version,
          inventory: { state: report.generalPrAssessmentSummary.observations.inventory.state, changedArtifacts: report.generalPrAssessmentSummary.observations.inventory.changedArtifacts, changedTestCandidates: report.generalPrAssessmentSummary.observations.inventory.changedTestCandidates },
          links: { state: report.generalPrAssessmentSummary.observations.links.state, linkedObjectives: report.generalPrAssessmentSummary.observations.links.linkedObjectives, supports: report.generalPrAssessmentSummary.observations.links.supports, tests: report.generalPrAssessmentSummary.observations.links.tests, implements: report.generalPrAssessmentSummary.observations.links.implements, contradicts: report.generalPrAssessmentSummary.observations.links.contradicts },
          coverage: { source: report.generalPrAssessmentSummary.observations.coverage.source, evidence: report.generalPrAssessmentSummary.observations.coverage.evidence }
        } } : {})
      }
    } : {}),
    requirements: (report?.requirements ?? []).map((item) => {
      const presentation = v2Report ? deriveRequirementPresentationV2(v2Report, item.requirementId) : undefined;
      return {
        id: safeText(item.requirementId) ?? "Unavailable",
        coverage: safeText(presentation?.observedEvidence ?? item.evidenceStatus ?? item.status) ?? "unclear",
        ...(presentation ? {
          outcome: presentation.outcome,
          outcome_label: presentation.outcomeLabel,
          outcome_basis: presentation.outcomeBasis,
          observed_evidence_label: presentation.observationLabel,
          evidence_visibility: presentation.evidenceVisibility
        } : {}),
        ...(item.sourceAuthority ? { source_authority: item.sourceAuthority } : {}),
        evidence_ids: item.evidenceRefs.map((reference) => safeText(reference) ?? "Unavailable"),
        evidence_gaps: item.gaps.map((gap) => safeText(gap) ?? "Unavailable")
      };
    }),
    checks: {
      ci: safeText(report?.testing?.ciStatus) ?? "unavailable",
      lint: safeText(report?.testing?.lintStatus) ?? "unavailable",
      typecheck: safeText(report?.testing?.typecheckStatus) ?? "unavailable"
    },
    evidence_locations: (report?.evidenceIndex ?? []).map((item) => ({
      id: safeText(item.id) ?? "Unavailable",
      safe_location: safeText(item.locator) ?? null
    })),
    priority_files: (report?.reviewPriority ?? []).map((item) => ({
      safe_location: safeText(item.path) ?? "Unavailable",
      priority: safeText(item.priority) ?? "unknown"
    })),
    suggested_next_step: safeText(report?.reprompt?.prompt) ?? null,
    ai_analysis: report?.semanticAnalysis
      ? { status: report.semanticAnalysis.status, attempts: report.semanticAnalysis.attempts }
      : report?.semantic
        ? { status: "included" as const, attempts: 1 as const }
        : null,
    ai_evidence_reading: semantic ? {
      requirement_evidence_relations: semantic.requirement_evidence_relations.map((item) => ({
        requirement_id: safeText(item.requirement_id) ?? "Unavailable",
        evidence_id: safeText(item.evidence_id) ?? "Unavailable",
        relation: item.relation,
        rationale: safeText(item.rationale) ?? "Unavailable",
        uncertainty: item.uncertainty
      })),
      requirement_coverage: semantic.requirement_assessments.map((item) => ({
        requirement_id: safeText(item.requirement_id) ?? "Unavailable",
        evidence_support: item.evidence_support,
        summary: safeText(item.summary) ?? "Unavailable",
        evidence_ids: item.evidence_ids.map((id) => safeText(id) ?? "Unavailable"),
        uncertainty: item.uncertainty
      })),
      evidence_gaps: semantic.evidence_gaps.map((item) => ({
        requirement_id: safeText(item.requirement_id) ?? "Unavailable",
        gap_type: item.gap_type,
        priority: item.priority,
        description: safeText(item.description) ?? "Unavailable",
        review_impact: safeText(item.review_impact) ?? "Unavailable",
        needed_evidence: safeText(item.needed_evidence) ?? "Unavailable",
        evidence_ids: item.evidence_ids.map((id) => safeText(id) ?? "Unavailable"),
        uncertainty: item.uncertainty
      })),
      review_targets: semantic.review_targets.map((item) => ({
        target_type: item.target_type,
        target_evidence_id: safeText(item.target_evidence_id) ?? "Unavailable",
        priority: item.priority,
        reason: safeText(item.reason) ?? "Unavailable",
        inspection_goal: safeText(item.inspection_goal) ?? "Unavailable",
        requirement_ids: item.requirement_ids.map((id) => safeText(id) ?? "Unavailable"),
        evidence_ids: item.evidence_ids.map((id) => safeText(id) ?? "Unavailable"),
        uncertainty: item.uncertainty
      })),
      remediation_requests: semantic.remediation_requests.map((item) => ({
        requirement_id: safeText(item.requirement_id) ?? "Unavailable",
        request_type: item.request_type,
        priority: item.priority,
        instruction: safeText(item.instruction) ?? "Unavailable",
        rationale: safeText(item.rationale) ?? "Unavailable",
        expected_evidence: safeText(item.expected_evidence) ?? "Unavailable",
        evidence_ids: item.evidence_ids.map((id) => safeText(id) ?? "Unavailable"),
        uncertainty: item.uncertainty
      })),
      uncertainties: semantic.uncertainties.map((item) => ({
        uncertainty_type: item.uncertainty_type,
        impact: item.impact,
        description: safeText(item.description) ?? "Unavailable",
        needed_information: safeText(item.needed_information) ?? "Unavailable",
        requirement_ids: item.requirement_ids.map((id) => safeText(id) ?? "Unavailable"),
        evidence_ids: item.evidence_ids.map((id) => safeText(id) ?? "Unavailable")
      }))
    } : null
  };
}

function verificationOutcomeNote(state: "authoritative" | "author_claim" | "absent" | "invalid"): string {
  if (state === "absent") return "No approved verification contract; observed evidence does not establish the requirement outcome.";
  if (state === "invalid") return "The supplied verification contract was invalid; observed evidence does not establish the requirement outcome.";
  if (state === "author_claim") return "PR-description contract; reviewer confirmation is required for the requirement outcome.";
  return "Requirement outcomes are evaluated against an approved verification contract.";
}

function verificationOutcomeCode(state: "authoritative" | "author_claim" | "absent" | "invalid"): ReportExportCode {
  if (state === "absent") return "outcome.absent";
  if (state === "invalid") return "outcome.invalid";
  if (state === "author_claim") return "outcome.authorClaim";
  return "outcome.authoritative";
}

function verificationContractGuidance(state: "authoritative" | "author_claim" | "absent" | "invalid" | undefined): ReportExportCode | undefined {
  if (state === "absent") return "guidance.contractMissing";
  if (state === "invalid") return "guidance.contractInvalid";
  return undefined;
}

function assertCopyEligible(detail: DashboardExportDetail): void {
  if (detail.freshness !== "current" || detail.copyEligible !== true) {
    throw new Error("Dashboard report is not current and copy eligible.");
  }
}

function safeText(value: string | undefined): string | undefined {
  if (!value) return undefined;
  return redactSecrets(value);
}
