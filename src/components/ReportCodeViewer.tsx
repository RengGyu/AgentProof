"use client";
import {reportCopy} from "./report-copy";
import { loadingState } from "./loading-state";
import { uiServerText } from "@/lib/ui-text";
import { useAppLanguage } from "./AppLanguageText";
import type {ReportLanguage} from "@/lib/tenant-report-language";
import { useEffect, useState } from "react";
import type { PrEvidenceReviewItem } from "@/lib/pr-evidence-review";
import { reportCodeReference, type ReportCodeDiff, type ReportCodeExcerpt } from "@/lib/report-code-reference";
import { webWorkspaceClient, type WorkspaceClient } from "@/lib/workspace-client";

// Validated excerpts already read on this page, in memory only (never stored).
// Bounded, and cleared on sign-out, so reopening code needs no new request.
const codeCache = new Map<string, ReportCodeExcerpt>();
type CodeError = { kind: "server"; text: string } | { kind: "mismatch" } | { kind: "failed" };
class CodeLoadError extends Error { constructor(readonly detail: CodeError) { super(detail.kind); } }
const CODE_CACHE_LIMIT = 40;
export function clearReportCodeCache() { codeCache.clear(); }

/** range: a cited line range inside the same exact-revision file; it only changes highlighting, never what the server reads. */
/** paneOwned: a parent code pane owns the single close control, so this viewer stays open without its own toggle. */
/** compareBase (E97): also ask for the same file at the report's base and show the changed lines first. */
export function ReportCodeViewer({ item, reportId, runtime = webWorkspaceClient, initiallyOpen = false, range, locale, paneOwned = false, compareBase = false }: { item: PrEvidenceReviewItem; reportId: string; runtime?: WorkspaceClient; initiallyOpen?: boolean; locale?: ReportLanguage; range?: { startLine: number; endLine: number }; paneOwned?: boolean; compareBase?: boolean }) {
  const t = reportCopy(locale);
  // A load error is an app message, not report content: it follows the app language.
  const appLanguage = useAppLanguage(), appText = reportCopy(appLanguage);
  const [open, setOpen] = useState(initiallyOpen || paneOwned);
  const [retry, setRetry] = useState(0);
  const [result, setResult] = useState<{ key: string; code?: ReportCodeExcerpt; error?: CodeError } | null>(null);
  const reference = reportCodeReference(item);
  const cacheKey = `${reportId}:${reference}${compareBase ? ":base" : ""}`;
  const [fullView, setFullView] = useState(false);
  const key = `${cacheKey}:${retry}`;
  useEffect(() => {
    if (!open || codeCache.has(cacheKey)) return;
    const controller = new AbortController();
    setResult(null);
    void (async () => {
      try {
        const query = new URLSearchParams({ reportId, reference, ...(compareBase ? { compare: "base" } : {}) });
        const response = await runtime.request(`/api/dashboard/report-code?${query}`, { cache: "no-store", signal: controller.signal });
        const body = await response.json().catch(() => null);
        if (!response.ok) throw new CodeLoadError(typeof body?.error === "string" ? { kind: "server", text: body.error.slice(0, 400) } : { kind: "failed" });
        if (!validExcerpt(body, item)) throw new CodeLoadError({ kind: "mismatch" });
        if (controller.signal.aborted) return;
        codeCache.delete(cacheKey);
        codeCache.set(cacheKey, body);
        if (codeCache.size > CODE_CACHE_LIMIT) codeCache.delete(codeCache.keys().next().value!);
        setResult({ key, code: body });
      } catch (error) {
        if (!controller.signal.aborted) setResult({ key, error: error instanceof CodeLoadError ? error.detail : { kind: "failed" } });
      }
    })();
    return () => controller.abort();
  }, [open, key, reportId, reference, item.url, runtime, compareBase]);
  const cachedCode = codeCache.get(cacheKey);
  const current = cachedCode ? { key, code: cachedCode, error: undefined } : result?.key === key ? result : null;
  const highlighted = (line: number) => range ? line >= range.startLine && line <= range.endLine : line === current?.code?.focusLine;
  const rangeOutside = Boolean(range && current?.code?.lines.length && !current.code.lines.some(line => highlighted(line.number)));
  return <div className="report-code-viewer">
    {paneOwned ? null : <button className="report-code-action" aria-label={t.codeAction(open,item.label)} aria-expanded={open} onClick={() => setOpen(value => !value)}>{open ? t.closeCode : t.readCode}</button>}
    {open ? <section className="report-code-panel" aria-label={t.codeRegion(item.label)}>
      {current?.code && !fullView && current.code.diff?.status === "modified" ? changedLinesView(current.code, current.code.diff, t, () => setFullView(true)) : !current ? loadingState(t.loadingCode, "block") : current.error ? <div role="alert" lang={appLanguage !== (locale === "ko" ? "ko" : "en") ? appLanguage : undefined}><p>{current.error.kind === "mismatch" ? appText.codeMismatch : current.error.kind === "server" ? uiServerText(current.error.text, appLanguage, appText.codeLoadFailed) : appText.codeLoadFailed}</p><button className="report-code-action" aria-label={appLanguage === "ko" ? "참조 코드 다시 읽기" : "Retry referenced code"} onClick={() => setRetry(value => value + 1)}>{appText.retryCode}</button></div> : current.code ? <>
        <header><code>{current.code.path}</code>{current.code.diff?.status === "added" ? <span className="report-code-new-file">{t.newFile}</span> : null}<span>{t.codeRevision(current.code.revision.slice(0, 12))}{range ? ` · ${t.codeLines(range.startLine, range.endLine)}` : current.code.focusLine ? ` · ${t.codeLine(current.code.focusLine)}` : ""} · {t.codeExcerptNote}</span></header>
        {current.code.lines.length ? <div className={`report-code-scroll${current.code.diff?.status === "added" ? " is-wrapped" : ""}`} tabIndex={0} role="region" aria-label={t.codeLinesRegion(current.code.path)}><pre><code>{current.code.lines.map(line => <span className={`report-code-line${highlighted(line.number) ? " is-reference" : ""}`} key={line.number}><span className="report-code-number" aria-label={t.codeLineNumber(line.number)}>{line.number}</span><span>{line.text || " "}</span>{"\n"}</span>)}</code></pre></div> : <p>{t.codeEmptyFile}</p>}
        {rangeOutside ? <p className="report-code-note">{t.codeCitedOutside(range!.startLine, range!.endLine)}</p> : null}
        {current.code.truncated ? <p className="report-code-note">{t.codeTotalLines(current.code.totalLines)}</p> : null}
        {current.code.diff?.status === "modified" ? <button type="button" className="report-code-action report-code-view-toggle" onClick={() => setFullView(false)}>{t.showChangedLines}</button> : null}
      </> : null}
    </section> : null}
  </div>;
}

/** E97: the file's changed lines between the report's base and head, each line wrapped; the full excerpt is one tap away. */
function changedLinesView(code: ReportCodeExcerpt, diff: ReportCodeDiff, t: ReturnType<typeof reportCopy>, onFull: () => void) {
  const sign = { add: "+", del: "−", same: " " } as const;
  return <>
    <header><code>{code.path}</code><span>{t.changedLines} · {t.diffAgainst(diff.baseRevision.slice(0, 7))} → {code.revision.slice(0, 7)}</span></header>
    <div className="report-code-diff" role="region" aria-label={`${t.changedLines}: ${code.path}`}>{diff.hunks.map((hunk, h) => <pre key={h}><code>{hunk.lines.map((line, i) =>
      <span className={`report-diff-line is-${line.kind}`} key={i}><span className="report-diff-number" aria-hidden="true">{line.kind === "del" ? line.oldNumber : line.newNumber}</span><span className="report-diff-sign" aria-label={line.kind === "add" ? t.diffAdded : line.kind === "del" ? t.diffRemoved : undefined}>{sign[line.kind]}</span><span className="report-diff-text">{line.text || " "}</span>{"\n"}</span>)}</code></pre>)}</div>
    {diff.truncated ? <p className="report-code-note">{t.codeTotalLines(code.totalLines)}</p> : null}
    <button type="button" className="report-code-action report-code-view-toggle" onClick={onFull}>{t.showFullExcerpt}</button>
  </>;
}

function validDiff(diff: any, totalLines: number): diff is ReportCodeDiff {
  if (!diff || !/^[a-f0-9]{40}$/i.test(diff.baseRevision ?? "") || !["modified", "added", "unchanged"].includes(diff.status) ||
      typeof diff.truncated !== "boolean" || !Array.isArray(diff.hunks) || (diff.status !== "modified" && diff.hunks.length)) return false;
  let size = 0, count = 0;
  return diff.hunks.every((hunk: any) => Array.isArray(hunk?.lines) && hunk.lines.length > 0 && hunk.lines.every((line: any) => {
    const number = (value: unknown) => value === undefined || (Number.isSafeInteger(value) && (value as number) >= 1);
    if (!line || !["same", "add", "del"].includes(line.kind) || typeof line.text !== "string" || !number(line.oldNumber) || !number(line.newNumber) ||
        (line.kind !== "del" && (!line.newNumber || line.newNumber > totalLines))) return false;
    size += line.text.length; count++;
    return size <= 16_000 && count <= 160;
  }));
}

function validExcerpt(body: any, item: PrEvidenceReviewItem): body is ReportCodeExcerpt {
  let revision: string | undefined;
  try { revision = new URL(item.url!).pathname.split("/")[4]; } catch { return false; }
  if (!body || body.reference !== reportCodeReference(item) || body.path !== item.label || body.revision !== revision ||
      body.focusLine !== item.line || !Number.isSafeInteger(body.totalLines) || body.totalLines < 0 || typeof body.truncated !== "boolean" ||
      !Array.isArray(body.lines) || body.lines.length > 80 || (body.diff !== undefined && !validDiff(body.diff, body.totalLines))) return false;
  let size = 0;
  return body.lines.every((line: any, index: number) => {
    if (!line || !Number.isSafeInteger(line.number) || line.number < 1 || line.number > body.totalLines ||
        typeof line.text !== "string" || (index > 0 && line.number !== body.lines[index - 1].number + 1)) return false;
    size += line.text.length;
    return size <= 16_000;
  });
}
