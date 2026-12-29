"use client";

import {
  AlertCircle,
  Bot,
  CheckCircle2,
  Clipboard,
  ClipboardList,
  Download,
  FileText,
  FileWarning,
  Gauge,
  GitCommitVertical,
  ListChecks,
  LockKeyhole,
  MessageSquareText,
  ShieldAlert,
  TestTube2
} from "lucide-react";
import { useMemo, useState } from "react";
import { presentEvidenceLimitation, presentEvidenceText } from "@/lib/tenant-report-language";
import { getExecutionEvidenceItems } from "@/lib/execution-evidence";
import { presentGeneralPrAssessmentSummary } from "@/lib/general-pr-assessment-presentation";
import { presentOrdinaryDocumentationSummary } from "@/lib/general-pr-documentation-presentation";
import { presentOrdinaryStaticSummary } from "@/lib/general-pr-static-types-presentation";
import { reportToGitHubComment, reportToMarkdown } from "@/lib/markdown";
import { writeTextWithBrowserFallback as writeClipboardText } from "@/lib/browser-clipboard";
import { buildPrEvidenceReview, usesPrEvidenceReview } from "@/lib/pr-evidence-review";
import type { CheckStatus, PriorityLevel, RequirementStatus, VerificationReport } from "@/lib/types";
import { deriveRequirementPresentationV2, isVerificationReportV2 } from "@/lib/requirement-presentation-v2";
import { PrEvidenceReview } from "@/components/PrEvidenceReview";
import {reportCopy} from "./report-copy";
import { reportViewCopy, type ReportViewCopy } from "./report-view-copy";
import { ReportCode, ReportOriginalTextNote, ReportText, ReportTextScope, Verbatim, reportTextString, useReportLanguage, useReportTextStore } from "./ReportText";
import { reportCodeLabel } from "@/lib/report-copy-codes";
import type { ReportLanguage } from "@/lib/tenant-report-language";
import { reportDisplayLanguage } from "@/lib/report-display-language";
import { ReportTopSummary } from "@/components/ReportTopSummary";

interface ReportViewProps {
  report: VerificationReport;
  mode?: "full" | "summary";
}

export function ReportView({ report, mode = "full" }: ReportViewProps) {
  // Every label inside the report follows the report's own language, never the app setting.
  const language = reportDisplayLanguage(report);
  const textStore = useReportTextStore(language, report);
  const localize = reportTextString(textStore);
  const t = reportCopy(language);
  const v = reportViewCopy(language);
  const isSummaryMode = mode === "summary";
  const markdown = useMemo(() => reportToMarkdown(report), [report]);
  const githubComment = useMemo(() => reportToGitHubComment(report), [report]);
  const evidenceById = useMemo(
    () => new Map(report.evidenceIndex.map((item) => [item.id, item])),
    [report.evidenceIndex]
  );
  const proofNodeByRequirement = useMemo(
    () => new Map(report.proofGraph.nodes.map((node) => [node.requirementId, node])),
    [report.proofGraph.nodes]
  );
  const executionEvidence = useMemo(() => getExecutionEvidenceItems(report.evidenceIndex), [report.evidenceIndex]);
  const requirementPresentationById = useMemo(() => {
    if (!isVerificationReportV2(report)) return new Map();
    return new Map(report.requirements.map((requirement) => [
      requirement.requirementId,
      deriveRequirementPresentationV2(report, requirement.requirementId, language)
    ]));
  }, [language, report]);
  const ordinaryPrAssessment = useMemo(
    () => isVerificationReportV2(report) && report.generalPrAssessmentSummary
      ? presentGeneralPrAssessmentSummary(report.generalPrAssessmentSummary, language)
      : undefined,
    [language, report]
  );
  const ordinaryPrReview = useMemo(
    () => !isSummaryMode && isVerificationReportV2(report) && usesPrEvidenceReview(report)
      ? buildPrEvidenceReview(report)
      : undefined,
    [isSummaryMode, report]
  );
  const [copiedAction, setCopiedAction] = useState<"report" | "comment" | "reprompt" | null>(null);
  const [actionMessage, setActionMessage] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const requirementStats = useMemo(() => {
    const counts: Record<RequirementStatus, number> = {
      met: 0,
      partial: 0,
      missing: 0,
      unclear: 0
    };

    for (const requirement of report.requirements) {
      counts[requirement.status] += 1;
    }

    return counts;
  }, [report.requirements]);
  const verificationAnswer = useMemo(
    () => isVerificationReportV2(report)
      ? getStrictVerificationAnswer([...requirementPresentationById.values()], v)
      : getVerificationAnswer(report.summary.priority, report.summary.evidenceCoverage, report.testing.ciStatus, v),
    [report, report.summary.evidenceCoverage, report.summary.priority, report.testing.ciStatus, requirementPresentationById, v]
  );
  const firstPriorityFiles = useMemo(
    () =>
      report.reviewPriority
        .filter((item) => item.path !== "Requirement evidence" && item.path !== "Test/build checks")
        .slice(0, 3),
    [report.reviewPriority]
  );
  const missingProofSummary = useMemo(
    () => getMissingProofSummary(report, requirementStats, v),
    [report, requirementStats, v]
  );
  // Read at render, not memoized: a line the copy table does not know must still reach the closing note.
  const repromptLead = getRepromptLead(report.reprompt.prompt, isSummaryMode, v, localize);
  const uncertaintyLine = getUncertaintyLine(report, isSummaryMode, v, language, localize);
  const visibleLimitations = useMemo(
    () => [...new Set((ordinaryPrReview?.mode === "change_summary"
      ? report.limitations.filter((item) => !isPurposeOnlyLimitation(item))
      : report.limitations).map(presentEvidenceLimitation))],
    [ordinaryPrReview?.mode, report.limitations]
  );

  async function copyText(text: string, action: "report" | "comment" | "reprompt") {
    try {
      await writeClipboardText(text);
      setCopiedAction(action);
      setActionMessage({ tone: "success", text: t.copiedClipboard });
      window.setTimeout(() => {
        setCopiedAction(null);
        setActionMessage(null);
      }, 1800);
      return true;
    } catch {
      setActionMessage({ tone: "error", text: t.copyDownloadFailed });
      return false;
    }
  }

  function downloadMarkdown() {
    try {
      const blob = new Blob([markdown], { type: "text/markdown;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = "agentproof-report.md";
      anchor.style.display = "none";
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      setActionMessage({ tone: "success", text: t.downloadStarted });
      window.setTimeout(() => setActionMessage(null), 1800);
    } catch {
      setActionMessage({ tone: "error", text: t.downloadFailed });
    }
  }

  return (
    <section className="report" lang={language === "ko" ? "ko" : undefined}><ReportTextScope language={language} store={textStore} placeNote={false}>
      <div className="panel summary-card decision-card">
        <div className="summary-head">
          <div className="summary-title">
            <p className="eyebrow">{v.verificationReport}</p>
            <h1><ReportText text={report.source.title} quoted /></h1>
            <p>{ordinaryPrReview ? (ordinaryPrReview.mode === "change_summary" ? v.changeSummaryLead : v.objectivesLead) : <ReportText text={report.summary.oneLine} />}</p>
          </div>
          <PriorityChip priority={report.summary.priority} v={v} />
        </div>

        <ReportTopSummary report={report} review={ordinaryPrReview ?? undefined} executionItems={executionEvidence} omitVerdictNotice />
        {isSummaryMode ? (
          <div className="notice summary-mode-notice">
            <AlertCircle size={15} />
            <span>{v.summaryOnlyNotice}</span>
          </div>
        ) : null}

        {!ordinaryPrReview ? <><div className="decision-strip">
          <div className="decision-copy">
            <span>
              <ShieldAlert size={15} />
              {v.evidenceAnswer}
            </span>
            <strong>{verificationAnswer.title}</strong>
            <p>{verificationAnswer.body}</p>
          </div>
          <div className="risk-strip">
            <span className="risk-strip-title">{v.inspectFirst}</span>
            <ul>
              {report.summary.topRisks.slice(0, 2).map((risk) => (
                <li key={risk}><ReportText text={risk} /></li>
              ))}
              {firstPriorityFiles.map((item) => (
                <li key={`${item.path}-${item.priority}`}>{formatPriorityLabel(item.priority, v)}: <Verbatim text={item.path} /></li>
              ))}
            </ul>
          </div>
        </div>

        {ordinaryPrAssessment ? (
          <div className="notice" aria-label={v.ordinaryAssessment}>
            <ShieldAlert size={15} />
            <span>
              <strong>{ordinaryPrAssessment.heading}:</strong> {ordinaryPrAssessment.conclusionLabel}. {ordinaryPrAssessment.sourceLabel}. {ordinaryPrAssessment.countsLabel}
              {ordinaryPrAssessment.reasonLabels.length > 0 ? ` ${ordinaryPrAssessment.reasonLabels.join(" ")}` : ""}
            </span>
          </div>
        ) : null}

        <div className="reviewer-brief" aria-label={v.reviewerCard}>
          <div className="reviewer-brief-item">
            <span>{v.topRisk}</span>
            <strong>{report.summary.topRisks[0] !== undefined ? <ReportText text={report.summary.topRisks[0]} /> : verificationAnswer.title}</strong>
          </div>
          <div className="reviewer-brief-item">
            <span>{v.missingProof}</span>
            <strong>{missingProofSummary}</strong>
          </div>
          <div className="reviewer-brief-item">
            <span>{v.firstFiles}</span>
            {firstPriorityFiles.length > 0 ? (
              <ul>
                {firstPriorityFiles.map((item) => (
                  <li key={`${item.path}-${item.reason}`}><Verbatim text={item.path} /></li>
                ))}
              </ul>
            ) : (
              <strong>{v.noFileFlagged}</strong>
            )}
          </div>
          <div className="reviewer-brief-item">
            <span>{v.testBuild}</span>
            <strong className={statusClass(report.testing.ciStatus)}>{formatStatus(report.testing.ciStatus, v)}</strong>
          </div>
          <div className="reviewer-brief-item">
            <span>{v.askAgentNext}</span>
            <strong>{repromptLead}</strong>
            {!isSummaryMode ? (
              <button className="button compact brief-copy" onClick={() => copyText(report.reprompt.prompt, "reprompt")}>
                {copiedAction === "reprompt" ? <CheckCircle2 size={15} /> : <Bot size={15} />}
                {copiedAction === "reprompt" ? v.copied : v.copy}
              </button>
            ) : null}
          </div>
        </div>

        <div className="uncertainty-line">
          <AlertCircle size={14} />
          <span>{uncertaintyLine}</span>
        </div>

        <div className="metric-grid">
          <Metric
            label={v.metricRequirements}
            value={`${requirementStats.met}/${report.requirements.length}`}
            icon={<ListChecks size={17} />}
          />
          <Metric label={v.metricCoverage} value={`${report.summary.evidenceCoverage}%`} icon={<Gauge size={17} />} />
          <Metric
            label={v.metricTestBuild}
            value={formatStatus(report.testing.ciStatus, v)}
            icon={<GitCommitVertical size={17} />}
            tone={statusClass(report.testing.ciStatus)}
          />
          <Metric label={v.metricMissingTests} value={String(report.testing.missingTests.length)} icon={<TestTube2 size={17} />} />
          <Metric label={v.metricProofGaps} value={String(report.proofGraph.summary.gapCount)} icon={<ShieldAlert size={17} />} />
        </div></> : null}

      {isVerificationReportV2(report) && report.ordinaryDocumentationSummary ? <details className="pr-evidence-context" aria-label={v.scopedDocumentation}><summary>{v.documentationEvidence}</summary><ul>{presentOrdinaryDocumentationSummary(report.ordinaryDocumentationSummary).map((line, index) => <li key={index}><ReportText text={line} /></li>)}</ul></details> : null}
      {isVerificationReportV2(report) && report.ordinaryStaticSummary ? <details className="pr-evidence-context" aria-label={v.scopedStatic}><summary>{v.staticEvidence}</summary><ul>{presentOrdinaryStaticSummary(report.ordinaryStaticSummary).map((line, index) => <li key={index}><ReportText text={line} /></li>)}</ul></details> : null}

        <div className="action-dock">
          <div className="action-dock-copy">
            <span>
              <LockKeyhole size={14} />
              {t.handoff}
            </span>
            <small>{t.handoffNote}</small>
          </div>
          <div className="report-actions" aria-label={t.exportActions}>
            {!isSummaryMode ? (
              <>
                <button className="button compact" onClick={() => copyText(markdown, "report")}>
                  {copiedAction === "report" ? <CheckCircle2 size={15} /> : <Clipboard size={15} />}
                  {copiedAction === "report" ? t.copied : t.copyReport}
                </button>
                <button className="button compact" onClick={() => copyText(githubComment, "comment")}>
                  {copiedAction === "comment" ? <CheckCircle2 size={15} /> : <MessageSquareText size={15} />}
                  {copiedAction === "comment" ? t.copied : t.copyPrComment}
                </button>
              </>
            ) : null}
            {!isSummaryMode ? (
              <button className="button compact" onClick={downloadMarkdown}>
                <Download size={15} />
                {t.download}
              </button>
            ) : null}
          </div>
        </div>
        {actionMessage ? <p className={`action-feedback ${actionMessage.tone}`}>{actionMessage.text}</p> : null}
      </div>

      <div className="report-body">
        <div className="stack report-main">
          {ordinaryPrReview ? <div className="card section-card"><PrEvidenceReview review={ordinaryPrReview} leadInSummary language={language} /></div> : <div className="card section-card">
            <div className="section-heading">
              <div>
                <p className="eyebrow">{v.coverageEyebrow}</p>
                <h2>{v.requirementEvidence}</h2>
              </div>
              <span className="muted small">
                {v.needVerification(requirementStats.partial + requirementStats.missing + requirementStats.unclear)}
              </span>
            </div>
            {report.requirements.map((requirement) => {
              const presentation = requirementPresentationById.get(requirement.requirementId);
              return <div className="requirement" key={requirement.requirementId}>
                <div className="requirement-status">
                  <StatusChip status={presentation?.outcome ?? requirement.status} v={v} />
                  <span>{v.confidence(Math.round(requirement.confidence * 100))}</span>
                </div>
                <div className="requirement-body">
                  <p><ReportText text={requirement.requirementText} quoted /></p>
                  {presentation ? <p className="muted small requirement-note"><span>{v.outcome}</span> {presentation.outcomeLabel}<br /><span>{v.outcomeBasis}</span> {presentation.outcomeBasis}<br /><span>{v.observedEvidence}</span> {presentation.observationLabel}</p> : null}
                  <p className="muted small requirement-note">
                    <span>{v.evidenceNote}</span> <ReportText text={requirement.reviewerNote} />
                  </p>
                  {requirement.gaps.length > 0 ? (
                    <ul className="plain-list">
                      {requirement.gaps.map((gap) => (
                        <li key={gap}><ReportText text={gap} /></li>
                      ))}
                    </ul>
                  ) : null}
                  {!isSummaryMode && requirement.evidenceRefs.length > 0 ? (
                    <EvidenceRefDetails refs={requirement.evidenceRefs} evidenceById={evidenceById} v={v} />
                  ) : null}
                  <ProofNodeDetails
                    node={proofNodeByRequirement.get(requirement.requirementId)}
                    evidenceById={evidenceById}
                    isSummaryMode={isSummaryMode}
                    v={v}
                  />
                </div>
              </div>;
            })}
          </div>}

          <div className="card section-card">
            <div className="section-heading">
              <div>
                <p className="eyebrow">{v.humanVerification}</p>
                <h2>{v.verificationPriority}</h2>
              </div>
            </div>
            <ul className="plain-list">
              {report.reviewPriority.length > 0 ? (
                report.reviewPriority.map((item) => (
                  <li key={`${item.path}-${item.reason}`}>
                    <span className={`evidence-label priority-${item.priority}`}>
                      {formatPriorityLabel(item.priority, v)} - {v.priorityPath[item.path] ? formatReviewPriorityPath(item.path, v) : <Verbatim text={item.path} />}
                    </span>
                    <ReportText text={item.reason} />
                    {!isSummaryMode ? <EvidenceRefDetails refs={item.evidenceRefs} evidenceById={evidenceById} v={v} /> : null}
                  </li>
                ))
              ) : (
                <li>{v.noPriorityFiles}</li>
              )}
            </ul>
          </div>

          {!isSummaryMode && !ordinaryPrReview ? (
            <details className="card disclosure-card">
              <summary>
                <span>
                  <FileText size={15} />
                  {v.agentClaims}
                </span>
                <small>{v.extracted(report.claims.length)}</small>
              </summary>
              {report.claims.length > 0 ? (
                <ul className="plain-list">
                  {report.claims.map((claim) => (
                    <li key={claim.id}>
                      <span className={claim.supported ? "evidence-label status-met" : "evidence-label status-unclear"}>
                        {claim.supported ? v.supported : v.unproven} - {claim.id}
                      </span>
                      <Verbatim text={claim.text} />
                      {claim.evidenceRefs.length > 0 ? (
                        <span className="muted small"> {v.claimEvidence} {claim.evidenceRefs.join(", ")}</span>
                      ) : null}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="muted small">{v.noClaims}</p>
              )}
            </details>
          ) : null}

          {!isSummaryMode ? (
            <details className="card disclosure-card">
              <summary>
                <span>
                  <ClipboardList size={15} />
                  {v.evidenceIndex}
                </span>
                <small>{v.items(report.evidenceIndex.length)}</small>
              </summary>
              <ul className="evidence-list">
                {report.evidenceIndex.slice(0, 12).map((item) => (
                  <li key={item.id}>
                    <span className="evidence-label">
                      <Verbatim text={item.id} /> - <ReportCode group="evidenceKind" code={item.kind} /> - <ReportText text={item.locator ?? item.label} quoted /> - {Math.round(item.confidence * 100)}%
                    </span>
                    <ReportText text={presentEvidenceText(item.summary)} quoted />
                  </li>
                ))}
              </ul>
            </details>
          ) : null}
        </div>

        <aside className="stack report-rail">
          <div className="card section-card">
            <div className="section-heading">
              <div>
                <p className="eyebrow">{v.riskEyebrow}</p>
                <h2>{v.risksAndScope}</h2>
              </div>
            </div>
            <ul className="plain-list">
              {report.summary.topRisks.map((risk) => (
                <li key={risk}>
                  <AlertCircle size={14} /> <ReportText text={risk} />
                </li>
              ))}
              {report.scope.suspected ? (
                report.scope.reasons.map((reason) => (
                  <li key={reason}>
                    <FileWarning size={14} /> <ReportText text={reason} />
                  </li>
                ))
              ) : (
                <li>{v.noOutOfScope}</li>
              )}
            </ul>
            {!isSummaryMode && report.scope.evidenceRefs && report.scope.evidenceRefs.length > 0 ? (
              report.scope.provenance && report.scope.provenance.length > 0 ? (
                <FindingProvenanceDetails provenance={report.scope.provenance} v={v} />
              ) : (
                <EvidenceRefDetails refs={report.scope.evidenceRefs} evidenceById={evidenceById} v={v} />
              )
            ) : null}
          </div>

          <div className="card section-card">
            <div className="section-heading">
              <div>
                <p className="eyebrow">{v.executionEyebrow}</p>
                <h2>{v.testingEvidence}</h2>
              </div>
            </div>
            <ul className="plain-list">
              <li>{v.testBuild}: {formatStatus(report.testing.ciStatus, v)}</li>
              <li>{v.lint}: {formatStatus(report.testing.lintStatus, v)}</li>
              <li>{v.typecheck}: {formatStatus(report.testing.typecheckStatus, v)}</li>
              {report.testing.missingTests.length > 0 ? (
                report.testing.missingTests.map((item) => (
                  <li key={item.path}>
                    <span className="evidence-label"><Verbatim text={item.path} /></span>
                    <ReportText text={item.why} />
                    {!isSummaryMode ? (
                      item.provenance && item.provenance.length > 0 ? (
                        <FindingProvenanceDetails provenance={item.provenance} v={v} />
                      ) : (
                        <EvidenceRefDetails refs={item.evidenceRefs} evidenceById={evidenceById} v={v} />
                      )
                    ) : null}
                  </li>
                ))
              ) : (
                <li>{v.noMissingTests}</li>
              )}
            </ul>
          </div>

          {!isSummaryMode ? (
            <details className="card disclosure-card">
              <summary>
                <span>
                  <GitCommitVertical size={15} />
                  {v.executionEvidence}
                </span>
                <small>{v.items(executionEvidence.length)}</small>
              </summary>
              {executionEvidence.length > 0 ? (
                <ul className="evidence-list">
                  {executionEvidence.map((item) => (
                    <li key={item.id}>
                      <span className={`evidence-label status-${item.status}`}>
                        {language === "ko" ? v.checkStatus[item.status] ?? item.status : item.status.toUpperCase()} - <Verbatim text={item.id} /> - <ReportCode group="evidenceKind" code={item.kind} /> - <ReportText text={item.locator ?? item.label} quoted /> -{" "}
                        {Math.round(item.confidence * 100)}%
                      </span>
                      <ReportText text={item.displaySummary} quoted />
                      <FailureLocationLine locations={item.failureLocations} v={v} />
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="muted small">{v.noExecutionEvidence}</p>
              )}
            </details>
          ) : null}

          {!isSummaryMode && !ordinaryPrReview ? (
            <div className="card section-card">
              <div className="card-title-row">
                <div>
                  <p className="eyebrow">{v.nextAgentTask}</p>
                  <h2>{v.agentReprompt}</h2>
                </div>
                <button className="button compact" onClick={() => copyText(report.reprompt.prompt, "reprompt")}>
                  {copiedAction === "reprompt" ? <CheckCircle2 size={15} /> : <Bot size={15} />}
                  {copiedAction === "reprompt" ? v.copied : v.copy}
                </button>
              </div>
              {/* The prompt is copied to a coding agent as written; it is shown as is. */}
              <pre className="reprompt" translate={language === "ko" ? "no" : undefined} lang={language === "ko" ? "en" : undefined}>{presentEvidenceText(report.reprompt.prompt)}</pre>
            </div>
          ) : null}

          <div className="card section-card">
            <div className="section-heading">
              <div>
                <p className="eyebrow">{v.boundaryEyebrow}</p>
                <h2>{v.limitations}</h2>
              </div>
            </div>
            {visibleLimitations.length > 0 ? (
              <ul className="plain-list">
                {visibleLimitations.map((limitation) => (
                  <li key={limitation}>{/^[a-z]+(?:_[a-z]+)+$/.test(limitation) ? <ReportCode group="purposeLimitation" code={limitation} /> : <ReportText text={limitation} />}</li>
                ))}
              </ul>
            ) : (
              <p className="muted small">{v.noLimitations}</p>
            )}
          </div>
        </aside>
      </div>
      {isVerificationReportV2(report) && report.purposeReview?.clauses.length ? <p className="report-purpose-verdict-notice">{t.verdictEvidenceNotice}</p> : null}
      <ReportOriginalTextNote />
    </ReportTextScope></section>
  );
}

function Metric({
  label,
  value,
  icon,
  tone
}: {
  label: string;
  value: string;
  icon: React.ReactNode;
  tone?: string;
}) {
  return (
    <div className="metric">
      <span>{icon} {label}</span>
      <strong className={tone}>{value}</strong>
    </div>
  );
}

function PriorityChip({ priority, v }: { priority: PriorityLevel; v: ReportViewCopy }) {
  return <span className={`priority-chip priority-${priority}`}>{formatPriorityLabel(priority, v)}</span>;
}

function StatusChip({ status, v }: { status: RequirementStatus; v: ReportViewCopy }) {
  const label = v.requirementStatus[status] ?? v.requirementStatus.unclear;
  return (
    <span className={`priority-chip status-${status}`}>
      <ClipboardList size={14} />
      {label}
    </span>
  );
}

function EvidenceRefDetails({
  refs,
  evidenceById,
  v
}: {
  refs?: string[];
  evidenceById: Map<string, VerificationReport["evidenceIndex"][number]>;
  v: ReportViewCopy;
}) {
  if (!refs || refs.length === 0) return null;

  return (
    <details className="evidence-details">
      <summary>{v.citedEvidenceCount(refs.length)}</summary>
      <EvidenceRefs refs={refs} evidenceById={evidenceById} compact v={v} />
    </details>
  );
}

function FindingProvenanceDetails({
  provenance,
  v
}: {
  provenance?: VerificationReport["testing"]["missingTests"][number]["provenance"] | VerificationReport["scope"]["provenance"];
  v: ReportViewCopy;
}) {
  if (!provenance || provenance.length === 0) return null;

  return (
    <details className="evidence-details">
      <summary>{v.findingProvenance(provenance.length)}</summary>
      <div className="evidence-ref-block">
        <span className="evidence-label">{v.resolvedSource}</span>
        <ul className="evidence-list compact-list">
          {provenance.map((item) => (
            <li key={`${item.evidenceRef}-${item.locator ?? item.sourceType}`}>
              <span className="evidence-label">
                <Verbatim text={item.evidenceRef} /> - <ReportCode group="evidenceKind" code={item.sourceType} /> - {item.locator ? <ReportText text={item.locator} quoted /> : v.locationNotRecorded} - {Math.round(item.confidence * 100)}%
              </span>
              <ReportText text={item.evidenceText} quoted />
            </li>
          ))}
        </ul>
      </div>
    </details>
  );
}

function EvidenceRefs({
  refs,
  evidenceById,
  compact = false,
  v
}: {
  refs?: string[];
  evidenceById: Map<string, VerificationReport["evidenceIndex"][number]>;
  compact?: boolean;
  v: ReportViewCopy;
}) {
  if (!refs || refs.length === 0) return null;

  return (
    <div className="evidence-ref-block">
      <span className="evidence-label">{v.citedEvidence}</span>
      <ul className={`evidence-list${compact ? " compact-list" : ""}`}>
        {refs.map((ref) => {
          const evidence = evidenceById.get(ref);

          return (
            <li key={ref}>
              <span className="evidence-label">
                <EvidenceRefLabel id={ref} evidence={evidence} />
              </span>
              {evidence ? <ReportText text={presentEvidenceText(evidence.summary)} quoted /> : v.evidenceNotFound}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function ProofNodeDetails({
  node,
  evidenceById,
  isSummaryMode,
  v
}: {
  node?: VerificationReport["proofGraph"]["nodes"][number];
  evidenceById: Map<string, VerificationReport["evidenceIndex"][number]>;
  isSummaryMode: boolean;
  v: ReportViewCopy;
}) {
  if (!node) return null;

  const citedRefs = Array.from(new Set([
    ...node.implementationEvidenceRefs,
    ...node.targetedTestEvidenceRefs,
    ...node.executionEvidenceRefs,
    ...node.gapSignals.flatMap((gap) => gap.evidenceRefs)
  ]));

  return (
    <details className="evidence-details">
      <summary>
        {v.proofGraph(node.implementationEvidenceRefs.length, node.targetedTestEvidenceRefs.length, node.executionEvidenceRefs.length, node.gapSignals.length)}
      </summary>
      {node.firstFiles.length > 0 ? (
        <p className="muted small requirement-note">
          <span>{v.firstFilesLabel}</span> <Verbatim text={node.firstFiles.join(", ")} />
        </p>
      ) : null}
      {node.gapSignals.length > 0 ? (
        <ul className="plain-list">
          {node.gapSignals.map((gap) => (
            <li key={`${node.requirementId}-${gap.kind}-${gap.message}`}>
              <span className={`evidence-label priority-${gap.severity}`}>
                {formatPriorityLabel(gap.severity, v)} - <ReportCode group="gapKind" code={gap.kind} display={gap.kind.replaceAll("_", " ")} />
              </span>
              <ReportText text={gap.message} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted small">{v.noProofGap}</p>
      )}
      {!isSummaryMode && citedRefs.length > 0 ? (
        <EvidenceRefs refs={citedRefs} evidenceById={evidenceById} compact v={v} />
      ) : null}
    </details>
  );
}

function FailureLocationLine({
  locations,
  v
}: {
  locations: ReturnType<typeof getExecutionEvidenceItems>[number]["failureLocations"];
  v: ReportViewCopy;
}) {
  if (locations.length === 0) return null;

  const shown = locations.slice(0, 3);
  const hiddenCount = Math.max(0, locations.length - shown.length);

  return (
    <p className="muted small requirement-note">
      <span>{v.failureLocations}</span>{" "}
      {shown.map((location, index) => {
        const locator = location.line ? `${location.path}:${location.line}` : location.path;

        return (
          <span key={`${location.level}-${locator}`}>
            {index > 0 ? ", " : ""}
            <code>{locator}</code>
          </span>
        );
      })}
      {hiddenCount > 0 ? v.moreLocations(hiddenCount) : ""}
    </p>
  );
}

function statusClass(status: CheckStatus): string {
  return `status-${status}`;
}

function isPurposeOnlyLimitation(value: string): boolean {
  return value.startsWith("No original task text was provided and no single valid linked issue was available");
}

function formatStatus(status: CheckStatus, v: ReportViewCopy): string {
  return v.checkStatus[status] ?? status.charAt(0).toUpperCase() + status.slice(1);
}

function formatPriorityLabel(priority: PriorityLevel, v: ReportViewCopy): string {
  return v.priority[priority] ?? priority.charAt(0).toUpperCase() + priority.slice(1);
}

function getMissingProofSummary(
  report: VerificationReport,
  requirementStats: Record<RequirementStatus, number>,
  v: ReportViewCopy
): string {
  const weakRequirements = requirementStats.partial + requirementStats.missing + requirementStats.unclear;
  const missingTests = report.testing.missingTests.length;
  const proofGaps = report.proofGraph.summary.gapCount;
  const parts: string[] = [];

  if (report.testing.ciStatus !== "passed") {
    parts.push(v.missingParts.testBuild(formatStatus(report.testing.ciStatus, v)));
  }

  if (missingTests > 0) {
    parts.push(v.missingParts.missingTests(missingTests));
  }

  if (proofGaps > 0) {
    parts.push(v.missingParts.proofGaps(proofGaps));
  }

  if (weakRequirements > 0) {
    parts.push(v.missingParts.weak(weakRequirements));
  }

  return parts.length > 0 ? parts.join(" | ") : v.missingParts.none;
}

function EvidenceRefLabel({ id, evidence }: { id: string; evidence?: VerificationReport["evidenceIndex"][number] }) {
  const language = useReportLanguage();
  // English keeps the single stored line byte for byte.
  if (language !== "ko") return <>{id}{evidence ? ` - ${evidence.kind} - ${evidence.locator ?? evidence.label} - ${Math.round(evidence.confidence * 100)}%` : ""}</>;
  return <><Verbatim text={id} />{evidence ? <> - <ReportCode group="evidenceKind" code={evidence.kind} /> - <ReportText text={evidence.locator ?? evidence.label} quoted /> - {Math.round(evidence.confidence * 100)}%</> : null}</>;
}

function getRepromptLead(prompt: string, isSummaryMode: boolean, v: ReportViewCopy, localize: (text: string) => string): string {
  if (isSummaryMode) {
    return v.repromptHidden;
  }

  const lead = prompt
    .split(/\n+/)
    .map((line) => line.trim())
    .find((line) => line.length > 0 && !/^agentproof/i.test(line));
  const line = lead?.replace(/^[-*\d.)\s]+/, "").trim();
  const normalized = line ? localize(line) : v.repromptFallback;

  return normalized.length > 130 ? `${normalized.slice(0, 127).trim()}...` : normalized;
}

function getUncertaintyLine(report: VerificationReport, isSummaryMode: boolean, v: ReportViewCopy, language: ReportLanguage, localize: (text: string) => string): string {
  const firstLimitation = report.limitations.find((limitation) =>
    !/shared report omits raw evidence/i.test(limitation)
  );

  if (firstLimitation) {
    const line = presentEvidenceLimitation(`Limit: ${firstLimitation}`);
    if (!line.startsWith("Limit: ")) return localize(line);
    const limit = line.slice(7);
    const code = language === "ko" && /^[a-z]+(?:_[a-z]+)+$/.test(limit) ? reportCodeLabel("purposeLimitation", limit, "ko") : undefined;
    return `${v.limitPrefix} ${code?.known ? code.text : localize(limit)}`;
  }

  if (isSummaryMode) {
    return v.summaryUncertainty;
  }

  return v.fullUncertainty;
}

function formatReviewPriorityPath(path: string, v: ReportViewCopy): string {
  return v.priorityPath[path] ?? path;
}

function getVerificationAnswer(priority: PriorityLevel, evidenceCoverage: number, ciStatus: CheckStatus, v: ReportViewCopy) {
  if (priority === "blocker") return v.answer.blocker;
  if (priority === "high") return v.answer.high;
  if (priority === "medium") {
    return { title: v.answer.medium.title, body: v.answer.medium.body(evidenceCoverage, formatStatus(ciStatus, v)) };
  }
  return v.answer.low;
}

function getStrictVerificationAnswer(presentations: Array<ReturnType<typeof deriveRequirementPresentationV2>>, v: ReportViewCopy) {
  const primary = presentations.find((item) => item.outcome !== "met") ?? presentations[0];
  if (!primary) return v.answer.none;
  return {
    title: primary.outcomeLabel,
    body: `${primary.outcomeBasis} ${v.answer.observed} ${primary.observationLabel}.`
  };
}
