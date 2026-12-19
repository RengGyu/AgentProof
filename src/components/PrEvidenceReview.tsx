import { Fragment } from "react";
import { ReportTopSummary } from "./ReportTopSummary";
import { reportCopy } from "./report-copy";
import { reportViewCopy, type ReportViewCopy } from "./report-view-copy";
import { ReportCode, ReportText, ReportTextScope, useReportTextString } from "./ReportText";
import { purposeReviewDisplayLanguage } from "@/lib/report-display-language";
import type { ReportLanguage } from "@/lib/tenant-report-language";
import type { PrEvidenceReview as PrEvidenceReviewModel, PrEvidenceReviewItem } from "@/lib/pr-evidence-review";
import { ReportCodeViewer } from "./ReportCodeViewer";
import { PurposeCodeEvidence, type CodeSelection } from "./PurposeCodeEvidence";
import type { WorkspaceClient } from "@/lib/workspace-client";

type CodeContext = { reportId: string; runtime?: WorkspaceClient };
type Copy = { v: ReportViewCopy; language: ReportLanguage };

/** leadInSummary: a ReportTopSummary above already shows every purpose, so its sentences are not repeated; the cited code reader takes their place.
 *  externalCodePane: the dashboard renders that reader in its own code pane, so it is not mounted here a second time. */
/** language: the report's own language (reportDisplayLanguage); without it, the purpose review's language, else English. */
export function PrEvidenceReview({ review, compact = false, codeContext, leadInSummary = false, codeSelection, externalCodePane = false, language: reportLanguage }: { review: PrEvidenceReviewModel; compact?: boolean; codeContext?: CodeContext; leadInSummary?: boolean; codeSelection?: CodeSelection; externalCodePane?: boolean; language?: ReportLanguage }) {
  const language = reportLanguage ?? purposeReviewDisplayLanguage(review.purposeReview);
  const v = reportViewCopy(language), copy: Copy = { v, language };
  const objectives = review.mode === "objectives" ? review.objectives : [];
  // Files already listed under an objective are not repeated as "other" changes.
  const shown = new Set(objectives.flatMap(objective => [objective.firstInspection, ...objective.code, ...objective.tests, ...(objective.moreContext ?? [])]).filter(Boolean).map(item => `${item!.label}:${item!.line ?? 0}`));
  const otherChanges = review.mode === "objectives" ? review.changes.filter(item => !shown.has(`${item.label}:${item.line ?? 0}`)) : review.changes;
  return <ReportTextScope language={language}><PrEvidenceReviewBody review={review} compact={compact} codeContext={codeContext} leadInSummary={leadInSummary} codeSelection={codeSelection} externalCodePane={externalCodePane} copy={copy} objectives={objectives} otherChanges={otherChanges} /></ReportTextScope>;
}

function PrEvidenceReviewBody({ review, compact, codeContext, leadInSummary, codeSelection, externalCodePane, copy, objectives, otherChanges }: { review: PrEvidenceReviewModel; compact: boolean; codeContext?: CodeContext; leadInSummary: boolean; codeSelection?: CodeSelection; externalCodePane: boolean; copy: Copy; objectives: PrEvidenceReviewModel["objectives"]; otherChanges: PrEvidenceReviewItem[] }) {
  const { v, language } = copy;
  const text = useReportTextString(language);
  return <section className={`pr-evidence-review${compact ? " compact" : ""}`} aria-label={v.prReview} lang={language === "ko" ? "ko" : undefined}>
    <div className="pr-evidence-review-heading">
      <h2 className="pr-evidence-accessible-heading">{v.prReview}</h2>
    </div>
    {leadInSummary && review.purposeReview && !externalCodePane ? <PurposeCodeEvidence review={review} reportId={codeContext?.reportId} runtime={codeContext?.runtime} selection={codeSelection} /> : null}
    {review.purpose?.flow === "explore_final_v1" ? <PurposeFacts review={review} leadInSummary={leadInSummary} language={language} /> : review.purpose ? <details className="pr-evidence-context"><summary>{v.statedPurpose}: <ReportCode group="purposeAchievement" code={review.purpose.overall} display={review.purpose.overall.replaceAll("_", " ")} /> (<ReportCode group="purposeState" code={review.purpose.state} />)</summary><p>{v.purposeAssessmentNote}</p>{review.purpose.goals.map((goal,index)=><section key={goal.goalId}><h4>{v.purposeN(index + 1)}: <ReportCode group="purposeAchievement" code={goal.achievement} display={goal.achievement.replaceAll("_", " ")} /></h4><p>{v.source}: {goal.authority === "author_claim" ? v.authorClaim : v.selectedSource}. {v.assurance}: <ReportCode group="purposeAssurance" code={goal.assurance} display={goal.assurance.replaceAll("_", " ")} />.</p><p>{v.implementation}: <ReportCode group="purposeImplementation" code={goal.implementation} />; {v.testRelation}: <ReportCode group="purposeTestRelation" code={goal.testRelation} display={goal.testRelation.replaceAll("_", " ")} />; {v.execution}: <ReportCode group="purposeExecution" code={goal.execution} display={goal.execution.replaceAll("_", " ")} />.</p></section>)}{review.purpose.limitations.length ? <p>{v.evidenceLimits}: {review.purpose.limitations.map((reason, index) => <Fragment key={reason}>{index ? "; " : ""}<ReportCode group="purposeLimitation" code={reason} display={reason.replaceAll("_", " ")} /></Fragment>)}</p> : null}</details> : null}
    {review.purposeReview ? (otherChanges.length?<details className="pr-evidence-context"><summary>{reportCopy(language).collectedChanges} ({otherChanges.length})</summary><EvidenceGroups items={otherChanges} codeContext={codeContext} copy={copy} /></details>:null) : review.mode === "change_summary" ? <>
      <h3>{v.collectedChanges}</h3>
      <EvidenceGroups items={review.changes} codeContext={codeContext} copy={copy} />
      <NextInspection text={review.nextInspection} copy={copy} />
    </> : <>{objectives.map((objective, index) => <details className="pr-evidence-objective" key={objective.id} open={index === 0}>
      <summary><span className="pr-objective-label">{v.objectiveN(index + 1)}</span><span className="pr-objective-title"><ReportText text={objective.text} quoted /></span></summary>
      {objective.firstInspection ? <EvidenceGroup title={v.inspectFirst} inspectFirst items={[objective.firstInspection]} codeContext={codeContext} copy={copy} /> : null}
      <div className="pr-evidence-groups">
        {(objective.moreContext ? objective.code.slice(0,1) : objective.code).length ? <EvidenceGroup title={objective.moreContext ? v.inspectFirst : v.code} inspectFirst={Boolean(objective.moreContext)} items={objective.moreContext ? objective.code.slice(0,1) : objective.code} codeContext={codeContext} copy={copy} /> : null}
        {objective.moreContext?.length ? <EvidenceGroup title={v.moreContext} items={objective.moreContext} codeContext={codeContext} copy={copy} /> : null}
        {objective.tests.length ? <EvidenceGroup title={v.tests} items={objective.tests} codeContext={codeContext} copy={copy} /> : null}
        {objective.execution.length ? <EvidenceGroup title={v.executionGroup} items={objective.execution} copy={copy} /> : null}
      </div>
      <NextInspection copy={copy} text={objective.nextInspection} first={objective.firstInspection ?? objective.code[0] ?? objective.tests[0] ?? objective.execution[0]} />
    </details>)}{otherChanges.length ? <details className="pr-evidence-context"><summary>{v.otherChanges} ({otherChanges.length})</summary><EvidenceGroups items={otherChanges} codeContext={codeContext} copy={copy} /></details> : null}</>}
    {review.retrievalNote || review.sourceLinks?.length ? <details className="pr-evidence-context"><summary>{reportCopy(language).sourcesAndScope}</summary>{review.retrievalNote ? <p><ReportText text={review.retrievalNote} /></p> : null}{review.sourceLinks?.map(link=><p key={link.url}><a href={link.url} target="_blank" rel="noreferrer">{v.openLink(text(link.label))}</a></p>)}</details> : null}
  </section>;
}

function EvidenceGroups({ items, codeContext, copy }: { items: PrEvidenceReviewItem[]; codeContext?: CodeContext; copy: Copy }) {
  return <div className="pr-evidence-groups">
    <EvidenceGroup title={copy.v.code} items={items.filter((item) => item.kind === "code")} codeContext={codeContext} copy={copy} />
    <EvidenceGroup title={copy.v.tests} items={items.filter((item) => item.kind === "test")} codeContext={codeContext} copy={copy} />
    <EvidenceGroup title={copy.v.executionGroup} items={items.filter((item) => item.kind === "execution")} copy={copy} />
  </div>;
}

function EvidenceGroup({ title, items, codeContext, copy: { v }, inspectFirst = false }: { title: string; items: PrEvidenceReviewItem[]; codeContext?: CodeContext; copy: Copy; inspectFirst?: boolean }) {
  const text = (value: string) => <ReportText text={value} />;
  return <section className={`pr-evidence-group${inspectFirst ? " inspect-first" : ""}`}>
    <h4>{title}</h4>
    {items.length ? <ul>{items.map((item) => <li key={item.evidenceId}>
      <div><code><ReportText text={item.label} quoted /></code>{item.line ? <span className="pr-evidence-line">{v.line(item.line)}</span> : null}{item.relation !== "collected" ? <span className={`pr-evidence-relation relation-${item.relation}`}>{v.relation[item.relation] ?? v.relation.collected}</span> : null}</div>
      {item.whyInspect ? <><span className="pr-evidence-why-label">{v.whyThisCode}</span><p>{text(item.whyInspect)}</p></> : null}
      {item.uncertainty ? <p>{text(item.uncertainty)}</p> : null}
      {item.candidateBasis ? <p>{text(item.candidateBasis)}</p> : null}
      {item.executionMeaning ? <p>{text(item.executionMeaning)}</p> : null}
      {item.url && item.kind !== "execution" && codeContext ? <ReportCodeViewer key={`${codeContext.reportId}:${item.evidenceId}:${item.line ?? 0}`} item={item} {...codeContext} /> : item.url ? <a href={item.url} target="_blank" rel="noreferrer">{item.kind === "execution" ? v.openCheckRun : item.line ? (item.relation === "candidate" || item.whyInspect ? v.openReferencedLines : v.openFirstChangedLine) : v.openAtCommit}</a> : null}
      {item.reviewQuestion ? <details className="muted small"><summary>{v.reviewerQuestion}</summary><p>{item.reviewQuestion}</p></details> : null}
    </li>)}</ul> : <p className="muted small">{v.noLinkedEvidence}</p>}
  </section>;
}

function NextInspection({ text, first, copy }: { text: string; first?: PrEvidenceReviewItem; copy: Copy }) {
  if (first && (text === `Inspect ${first.label}.` || text === `Inspect ${first.label}. ${first.whyInspect}`)) return null;
  return <p className="pr-evidence-next"><strong>{copy.v.nextToInspect}</strong> <ReportText text={text} /></p>;
}

export function PurposeFacts({ review, leadInSummary = false, language: reportLanguage }: { review: PrEvidenceReviewModel; leadInSummary?: boolean; language?: ReportLanguage }) {
  const v = reportViewCopy(reportLanguage ?? purposeReviewDisplayLanguage(review.purposeReview));
  const assessment = review.purposeFacts, facts = assessment?.facts;
  if (review.purposeReview) {
    if (leadInSummary) return null;
    return <ReportTopSummary report={{purposeReview:review.purposeReview}} review={review}/>;
  }
  if (!facts) return <section aria-label={v.purposeEvidence}>
    <h3>{v.purposeEvidence}</h3>
    <p>{v.savedSummaryOnly}</p>
  </section>;
  const refs = (ids: string[]) => <span>{ids.map(id => {
    const e = assessment.evidenceIndex.find(e => e.id === id);
    return <code key={id}> {e ? `${e.path}:${e.startLine}-${e.endLine} (${e.side}, ${e.revision})` : id}</code>;
  })}</span>;
  const observations = (items: typeof facts.clauses[number]['changeObservations']) => items.map((o, i) =>
    <p key={i}><strong>{o.basis === 'source_text' ? v.sourceQuotation : v.modelInterpretation}: </strong>{o.text}{refs(o.evidenceRefs)}</p>);
  return <section aria-label={v.purposeEvidence}>
    <h3>{v.purposeEvidence}</h3>
    <p>{v.purposeEvidenceNote}</p>
    {facts.clauses.map(c => {
      const goal = assessment.goals.find(g => g.clauseResults.some(r => r.clauseId === c.clauseId));
      const result = goal?.clauseResults.find(r => r.clauseId === c.clauseId);
      return <section key={c.clauseId}>
        <h4>{c.purpose}</h4>
        <p>{v.purposeSource(goal?.authority === 'author_claim')}</p>
        <p>{result?.implementation === 'supports' ? v.fit.supports : result?.implementation === 'contradicts' ? v.fit.contradicts : v.fit.other}</p>
        <h5>{v.changes}</h5>
        {c.changeObservations.length ? observations(c.changeObservations) : <p>{v.noChangeInterpretation}</p>}
        {c.testObservations.length ? <><h5>{v.testMeaning}</h5>{observations(c.testObservations)}</> : null}
        {result?.reasonCodes.includes('source_owned_execution_result') && result.criterionEvidenceRefs.length && (result.execution === 'checked_pass' || result.execution === 'checked_fail') ? <>
          <h5>{v.executionGroup}</h5><p><ReportCode group="purposeExecution" code={result.execution} display={result.execution.replaceAll('_', ' ')} />.{refs(result.criterionEvidenceRefs)}</p>
        </> : null}
      </section>;
    })}
  </section>;
}
