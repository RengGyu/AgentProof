"use client";
import { useId, useRef, useState, type FormEvent } from "react";
import "./ReportRowFeedback.css";
import type { PurposeReview } from "@/lib/purpose-contract";
import type { WorkspaceClient } from "@/lib/workspace-client";
import { useAppLanguage } from "./AppLanguageText";
import { REPORT_FEEDBACK_CATEGORIES, REPORT_FEEDBACK_MEMO_LIMIT, sendReportFeedback, shownReportVerdict, type ReportFeedbackCategory, type ReportFeedbackResult } from "@/lib/report-feedback";

const copy = {
  en: {
    open: "Report a problem with this row", legend: "What is wrong?", memo: "Note (optional, up to 500 characters)",
    categories: { verdict_wrong: "The verdict is wrong", explanation_wrong: "The explanation is wrong", missing: "Something is missing", other: "Other" },
    notice: "Sends your choice, your note, this row's verdict and your account to the DiffEvidence operator. Do not include code, passwords or personal information.",
    send: "Send", sending: "Sending…", saved: "Sent. Thank you.", limited: "You have reached today's limit. Try again tomorrow.", unavailable: "Not sent. The server could not save problem reports right now. Please try again later.", failed: "Not sent. Check your connection and try again."
  },
  ko: {
    open: "이 행의 문제 신고", legend: "무엇이 잘못되었나요?", memo: "메모 (선택, 500자 이내)",
    categories: { verdict_wrong: "판정이 틀림", explanation_wrong: "설명이 틀림", missing: "빠진 내용 있음", other: "기타" },
    notice: "선택한 항목, 메모, 이 행의 판정, 계정이 DiffEvidence 운영자에게 전송됩니다. 코드, 비밀번호, 개인정보는 적지 마세요.",
    send: "보내기", sending: "보내는 중…", saved: "보냈습니다. 감사합니다.", limited: "오늘 보낼 수 있는 횟수를 넘었습니다. 내일 다시 시도해 주세요.", unavailable: "보내지 못했습니다. 서버가 지금 신고를 저장하지 못했습니다. 나중에 다시 시도해 주세요.", failed: "보내지 못했습니다. 연결을 확인하고 다시 시도해 주세요."
  }
} as const;

/** One saved report row. Render it only for a stored report opened by its own workspace member. */
export function ReportRowFeedback({ reportId, clause, locale, runtime }: { reportId: string; clause: PurposeReview["clauses"][number]; locale?: string; runtime: Pick<WorkspaceClient, "request"> }) {
  // The form is part of the report row (report language); the send result is an app message (app language).
  const t = locale === "ko" ? copy.ko : copy.en;
  const appLanguage = useAppLanguage(), result = appLanguage === "ko" ? copy.ko : copy.en;
  const name = useId();
  const [category, setCategory] = useState<ReportFeedbackCategory | null>(null);
  const [memo, setMemo] = useState("");
  const [state, setState] = useState<"idle" | "sending" | ReportFeedbackResult>("idle");
  const summary = useRef<HTMLElement>(null);
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!category || state === "sending" || state === "saved") return;
    setState("sending");
    const result = await sendReportFeedback(runtime, { reportId, rowId: clause.clauseId, shownVerdict: shownReportVerdict(clause), category, memo });
    setState(result);
    // The form (and the Send button holding focus) goes away once sent; keep focus on this control.
    if (result === "saved") summary.current?.focus();
  }
  return <details className="report-row-feedback" data-feedback-row={clause.clauseId}>
    <summary ref={summary}>{t.open}</summary>
    {state === "saved" ? null : <form onSubmit={submit}>
      <fieldset disabled={state === "sending"}>
        <legend>{t.legend}</legend>
        {REPORT_FEEDBACK_CATEGORIES.map(item => <label className="report-row-feedback-choice" key={item}><input type="radio" name={name} value={item} checked={category === item} onChange={() => setCategory(item)} required />{t.categories[item]}</label>)}
        <label>{t.memo}<textarea value={memo} maxLength={REPORT_FEEDBACK_MEMO_LIMIT} onChange={event => setMemo(event.target.value)} /></label>
      </fieldset>
      <p>{t.notice}</p>
      <button type="submit" disabled={!category || state === "sending"}>{state === "sending" ? t.sending : t.send}</button>
    </form>}
    <p role={state === "failed" || state === "limited" || state === "unavailable" ? "alert" : "status"} lang={state !== "idle" && state !== "sending" && appLanguage !== (locale === "ko" ? "ko" : "en") ? appLanguage : undefined}>{state === "saved" || state === "limited" || state === "unavailable" || state === "failed" ? result[state] : ""}</p>
  </details>;
}
