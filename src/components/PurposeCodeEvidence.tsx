"use client";
import { useLayoutEffect, useRef, useState } from "react";
import { ExternalLink, List, X } from "lucide-react";
import { purposeClauseReferences, purposeVisibleClauses } from "@/lib/purpose-summary";
import { purposeReferenceUrl, type PrEvidenceReview, type PrEvidenceReviewItem } from "@/lib/pr-evidence-review";
import { reviewCodeItems } from "@/lib/report-code-reference";
import { purposeReferenceLabel } from "@/lib/shared-report-copy";
import type { WorkspaceClient } from "@/lib/workspace-client";
import { ReportCodeViewer } from "./ReportCodeViewer";
import { reportCopy } from "./report-copy";
import { Verbatim } from "./ReportText";
import { purposeReviewDisplayLanguage } from "@/lib/report-display-language";

type PurposeReference = NonNullable<PrEvidenceReview["purposeReview"]>["references"][number];
/** Choosing a location inside the reader carries no description origin; the caller clears any previous one. */
export type CodeSelection = { id?: string; onSelect: (id: string) => void };

/** Cited references in claim order, each once. */
export function citedPurposeReferences(review: PrEvidenceReview): PurposeReference[] {
  const saved = review.purposeReview;
  if (!saved) return [];
  const ids = [...new Set(purposeVisibleClauses(saved).flatMap(purposeClauseReferences))];
  return ids.flatMap(id => saved.references.filter(ref => ref.id === id));
}

/**
 * The stored collected-change item for the same file at the same exact revision, which the
 * authenticated report-code API already resolves. No match (e.g. a base-side location) means
 * the code is not readable here; nothing is guessed from paths or lines.
 */
export function purposeCodeItem(review: PrEvidenceReview, ref: PurposeReference): PrEvidenceReviewItem | undefined {
  return reviewCodeItems(review).find(item => {
    if (item.label !== ref.path || !item.url) return false;
    try { return new URL(item.url).pathname.split("/")[4] === ref.revision; } catch { return false; }
  });
}

export function readablePurposeReferenceIds(review: PrEvidenceReview | undefined, available: boolean): Set<string> {
  if (!review || !available) return new Set();
  return new Set(citedPurposeReferences(review).filter(ref => purposeCodeItem(review, ref)).map(ref => ref.id));
}

/** One reader for the report's cited locations: pick a location, read its exact-revision excerpt with the cited lines marked.
 *  paneOwned: rendered inside the report code pane, which owns the single close control. */
export function PurposeCodeEvidence({ review, reportId, runtime, selection, paneOwned = false }: { review: PrEvidenceReview; reportId?: string; runtime?: WorkspaceClient; selection?: CodeSelection; paneOwned?: boolean }) {
  const saved = review.purposeReview!;
  const language = purposeReviewDisplayLanguage(saved);
  const t = reportCopy(language);
  const refs = citedPurposeReferences(review);
  const [localId, setLocalId] = useState<string>();
  const selectedId = selection ? selection.id : localId, select = selection?.onSelect ?? setLocalId;
  const readable = (ref: PurposeReference) => reportId ? purposeCodeItem(review, ref) : undefined;
  const selected = refs.find(ref => ref.id === selectedId) ?? refs.find(ref => readable(ref)) ?? refs[0];
  const label = (ref: PurposeReference) => purposeReferenceLabel(ref, saved.references);
  const side = (ref: PurposeReference) => ref.side === "base" ? t.beforeChange : t.afterChange;
  const item = selected ? readable(selected) : undefined;
  const url = selected ? purposeReferenceUrl(review, selected) : undefined;
  return <section className="report-code-evidence" aria-label={t.citedCode} lang={language === "ko" ? "ko" : undefined}>
    <h3>{t.citedCode}</h3>
    {!refs.length ? <p className="muted small">{t.noCitedCode}</p> : <>
      <CodeRefList refs={refs} selectedId={selected?.id} label={label} side={side} t={t} lines={t.lines} onSelect={select} />
      {selected ? <div className="report-code-selected" data-reference-id={selected.id}>
        <p className="report-code-meta">{item && reportId ? (selected.side === "base" ? <span>{side(selected)}</span> : null) : <><code translate="no">{selected.path}</code><span>{side(selected)} · <Verbatim text={selected.revision.slice(0, 7)} language={language} /> · {t.lines} {selected.startLine}-{selected.endLine}</span></>}{url ? <a href={url} target="_blank" rel="noreferrer" aria-label={`${selected.path}, ${t.lines} ${selected.startLine}-${selected.endLine}, ${t.openOnGitHub}`}>GitHub <ExternalLink size={13} aria-hidden="true" /></a> : null}</p>
        {item && reportId ? <ReportCodeViewer key={`${reportId}:${selected.id}`} item={item} reportId={reportId} runtime={runtime} locale={language} initiallyOpen paneOwned={paneOwned} compareBase={selected.side === "head"} range={{ startLine: selected.startLine, endLine: selected.endLine }} /> : <p className="report-code-note">{t.codeOnGitHubOnly}</p>}
      </div> : null}
    </>}
  </section>;
}

/** E98: the location buttons take at most three rows; the rest open in a sheet listing every location.
 *  Only an after-change location goes unlabelled; a before-change one keeps its label. */
function CodeRefList({ refs, selectedId, label, side, t, lines, onSelect }: { refs: PurposeReference[]; selectedId?: string; label: (ref: PurposeReference) => string; side: (ref: PurposeReference) => string; t: ReturnType<typeof reportCopy>; lines: string; onSelect: (id: string) => void }) {
  const listRef = useRef<HTMLUListElement>(null), sheetRef = useRef<HTMLDialogElement>(null);
  const [overflowing, setOverflowing] = useState(false);
  useLayoutEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const measure = () => setOverflowing(list.scrollHeight > list.clientHeight + 1);
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(list);
    return () => observer.disconnect();
  }, [refs.length]);
  const button = (ref: PurposeReference, inSheet = false) => <button type="button" className={inSheet ? "report-code-ref report-code-sheet-ref" : "report-code-ref"} data-reference-id={inSheet ? undefined : ref.id} aria-pressed={ref.id === selectedId} aria-label={`${ref.path}, ${side(ref)}, ${lines} ${ref.startLine}-${ref.endLine}`} onClick={() => { onSelect(ref.id); if (inSheet) sheetRef.current?.close(); }}>
    <code translate="no">{inSheet ? `${ref.path}:${ref.startLine}-${ref.endLine}` : label(ref)}</code>{ref.side === "base" ? <span>{side(ref)}</span> : null}
  </button>;
  const openSheet = () => { const sheet = sheetRef.current; if (!sheet) return; if (typeof sheet.showModal === "function") sheet.showModal(); else sheet.setAttribute("open", ""); };
  return <div className={`report-code-refs-wrap${overflowing ? " is-overflowing" : ""}`}>
    <ul className="report-code-refs" ref={listRef}>{refs.map(ref => <li key={ref.id}>{button(ref)}</li>)}</ul>
    {overflowing ? <button type="button" className="report-code-refs-more" aria-haspopup="dialog" aria-label={t.showAllCitedCode(refs.length)} title={t.showAllCitedCode(refs.length)} onClick={openSheet}><List size={18} aria-hidden="true" /></button> : null}
    {overflowing ? <dialog className="report-code-sheet" ref={sheetRef} aria-label={t.allCitedCode} onClick={event => { if (event.target === event.currentTarget) event.currentTarget.close(); }}>
      <div className="report-code-sheet-head"><h4>{t.allCitedCode} <span>{refs.length}</span></h4><button type="button" className="report-code-sheet-close" aria-label={t.closeList} onClick={() => sheetRef.current?.close()}><X size={18} aria-hidden="true" /></button></div>
      <ul className="report-code-sheet-list">{refs.map(ref => <li key={ref.id}>{button(ref, true)}</li>)}</ul>
    </dialog> : null}
  </div>;
}
