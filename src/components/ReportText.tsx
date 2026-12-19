"use client";

import { createContext, Fragment, useContext, useMemo, useSyncExternalStore, type ReactNode } from "react";
import { copySegmentsText, localizeReportText, reportCodeLabel, type CopySegment, type ReportCodeGroup } from "@/lib/report-copy-codes";
import type { ReportLanguage } from "@/lib/tenant-report-language";

/**
 * Report text in the report's own language.
 * - Generated sentences are looked up by code (report-copy-codes); a sentence not in the table is shown
 *   as its original English, unmarked, and the report ends with one line saying so (Korean reports only).
 * - Quotes, paths, ids and check names are never translated; in a Korean report they carry
 *   translate="no" and, when written in Latin script, lang="en".
 * An English report renders exactly the stored text, with no added markup.
 */

/** A report's record of untranslated English; create it with useReportTextStore when the report itself needs text strings. */
export type ReportTextStore = { readonly language: ReportLanguage };

interface OriginalTextStore {
  language: ReportLanguage;
  record: () => void;
  hasOriginal: () => boolean;
  subscribe: (listener: () => void) => () => void;
}

const Scope = createContext<OriginalTextStore | null>(null);
/** True inside a scope that reuses an outer report's scope: the outer report places the closing note. */
const Nested = createContext(false);
const HANGUL = /[가-힣]/;

function createStore(language: ReportLanguage): OriginalTextStore {
  let shown = false;
  const listeners = new Set<() => void>();
  return {
    language,
    // Recorded while rendering; listeners hear about it after the render so the closing line can appear later too.
    record() {
      if (shown) return;
      shown = true;
      queueMicrotask(() => listeners.forEach(listener => listener()));
    },
    hasOriginal: () => shown,
    subscribe(listener) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    }
  };
}

/** One per rendered report. A nested scope with the same language reuses the outer one and adds no second note. */
export function ReportTextScope({ language, resetKey, children, placeNote = true, store: given }: { language: ReportLanguage; resetKey?: unknown; children: ReactNode; placeNote?: boolean; store?: ReportTextStore }) {
  const outer = useContext(Scope);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const created = useMemo(() => given ?? createStore(language), [given, language, resetKey]);
  const store = created as OriginalTextStore;
  if (outer && outer.language === language) return <Nested.Provider value={true}>{children}</Nested.Provider>;
  return <Scope.Provider value={store}><Nested.Provider value={false}>{children}{placeNote ? <ReportOriginalTextNote /> : null}</Nested.Provider></Scope.Provider>;
}

/** The closing line; placed by the scope, or by a report that wants it inside its own container (placeNote={false}). */
export function ReportOriginalTextNote() {
  const store = useContext(Scope);
  const nested = useContext(Nested);
  const shown = useSyncExternalStore(
    store?.subscribe ?? noSubscribe,
    () => store?.hasOriginal() ?? false,
    () => store?.hasOriginal() ?? false
  );
  if (!store || nested || store.language !== "ko" || !shown) return null;
  return <p className="report-original-note">일부 문장은 원문(영어)으로 표시돼요.</p>;
}

const noSubscribe = () => () => {};

/** The language a report's own text uses: the nearest report scope, else the given one, else English. */
export function useReportLanguage(language?: ReportLanguage): ReportLanguage {
  return useContext(Scope)?.language ?? language ?? "en";
}

/** Material shown exactly as recorded. */
export function Verbatim({ text, language }: { text: string; language?: ReportLanguage }) {
  const reportLanguage = useReportLanguage(language);
  if (reportLanguage !== "ko") return <>{text}</>;
  return <span translate="no" lang={!HANGUL.test(text) && /[A-Za-z]/.test(text) ? "en" : undefined}>{text}</span>;
}

/**
 * Generated report text. `quoted` marks text that is either a generated label or source material (a PR title,
 * an evidence label): when the table does not know it, it is shown verbatim rather than counted as untranslated.
 */
export function ReportText({ text, language, quoted = false }: { text: string; language?: ReportLanguage; quoted?: boolean }) {
  const store = useContext(Scope);
  const reportLanguage = store?.language ?? language ?? "en";
  if (reportLanguage !== "ko") return <>{text}</>;
  const segments = localizeReportText(text, "ko");
  if (quoted && segments.length === 1 && typeof segments[0] === "object" && "original" in segments[0]) return <Verbatim text={text} language="ko" />;
  return <Segments segments={segments} store={store} />;
}

/** A closed code shown as a label (evidence kind, gap kind, limitation code); an unknown code stays as stored. */
export function ReportCode({ group, code, language, display }: { group: ReportCodeGroup; code: string; language?: ReportLanguage; display?: string }) {
  const store = useContext(Scope);
  const reportLanguage = store?.language ?? language ?? "en";
  if (reportLanguage !== "ko") return <>{display ?? code}</>;
  const label = reportCodeLabel(group, code, "ko");
  if (label.known) return <>{label.text}</>;
  store?.record();
  return <span lang="en">{display ?? code}</span>;
}

/** Text form for attributes and joined strings; untranslated English still counts toward the closing note. */
export function useReportTextString(language?: ReportLanguage): (text: string) => string {
  const store = useContext(Scope);
  return textString(store?.language ?? language ?? "en", store);
}

/** The store a report hands to its own ReportTextScope, for text the report reads before its scope exists. */
export function useReportTextStore(language: ReportLanguage, resetKey?: unknown): ReportTextStore {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => createStore(language), [language, resetKey]);
}

/** Text form bound to a report's own store (see useReportTextStore). */
export function reportTextString(store: ReportTextStore): (text: string) => string {
  return textString(store.language, store as OriginalTextStore);
}

function textString(language: ReportLanguage, store: OriginalTextStore | null): (text: string) => string {
  return (text: string) => {
    if (language !== "ko") return text;
    const segments = localizeReportText(text, "ko");
    if (segments.some(isEnglishOriginal)) store?.record();
    return copySegmentsText(segments);
  };
}

function Segments({ segments, store }: { segments: CopySegment[]; store: OriginalTextStore | null }) {
  return <>{segments.map((segment, index) => {
    if (typeof segment === "string") return <Fragment key={index}>{segment}</Fragment>;
    if ("verbatim" in segment) return <Verbatim key={index} text={segment.verbatim} language="ko" />;
    // Text already in Korean (reviewer or model prose) is shown as written; it is not untranslated English.
    if (!isEnglishOriginal(segment)) return <Fragment key={index}>{segment.original}</Fragment>;
    store?.record();
    return <span key={index} lang="en">{segment.original}</span>;
  })}</>;
}

function isEnglishOriginal(segment: CopySegment): boolean {
  return typeof segment === "object" && "original" in segment && !HANGUL.test(segment.original);
}
