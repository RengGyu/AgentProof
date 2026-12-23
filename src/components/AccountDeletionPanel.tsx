"use client";

import React, { useEffect, useState } from "react";
import "./AccountDeletionPanel.css";
import { loadingState } from "./loading-state";
import { onAppLanguageChange, readAppLanguage, type AppLanguage } from "@/lib/app-language";

export type DeletionStatus = "ready" | "pending" | "completed" | "unauthorized" | "shared_workspace" | "unavailable";
export type DeletionResult = { status: DeletionStatus };
export function parseDeletionResult(value: unknown): DeletionResult {
  const status = (value as { status?: unknown } | null)?.status;
  return { status: ["ready", "pending", "completed", "unauthorized", "shared_workspace", "unavailable"].includes(String(status)) ? status as DeletionStatus : "unavailable" };
}

const COPY = {
  en: {
    resultUnknown: "We could not confirm the result. Check the status or retry; deletion has not been reported as complete.",
    title: "Delete your DiffEvidence account",
    p1: "This removes your personal DiffEvidence account, saved reports, repository connections, jobs, sessions, and associated identifiable service records from live storage. This cannot be undone.",
    p2: "Your GitHub account and repositories remain. The shared GitHub App is not uninstalled. Signing in after deletion creates a new, empty DiffEvidence account.",
    p3: "Cost records no longer linked to your account expire after 90 days. Deletion confirmation records expire after 24 hours. Both are removed by daily cleanup. Backups expire under the provider’s retention settings; they are not immediately erased. Restoring an older backup is not automatically reconciled with deletions.",
    checking: "Checking account…", completed: "Your DiffEvidence account and its associated live data have been deleted.",
    pending: "Deletion is in progress. Normal account access is blocked. We will retry automatically after active work has stopped; you can also retry below.",
    unauthorized: "Sign in with the GitHub account you used for DiffEvidence to request deletion or check a pending request.",
    shared: "This workspace has other members. Personal account deletion is unavailable because it would remove their data.",
    unavailable: "Account deletion is currently unavailable. Completion has not been confirmed. Please try again later.",
    confirm: "Type DELETE to confirm", deleting: "Deleting…", delete: "Permanently delete my account", retrying: "Retrying…", retry: "Retry deletion", checkAgain: "Check status again", continue: "Continue with GitHub", signInFailed: "GitHub sign-in could not be started."
  },
  ko: {
    resultUnknown: "결과를 확인하지 못했습니다. 상태를 확인하거나 다시 시도하세요. 삭제가 완료된 것으로 확인되지 않았습니다.",
    title: "DiffEvidence 계정 삭제",
    p1: "개인 DiffEvidence 계정, 저장된 보고서, 저장소 연결, 작업, 세션과 식별 가능한 관련 서비스 기록을 운영 저장소에서 삭제합니다. 되돌릴 수 없습니다.",
    p2: "GitHub 계정과 저장소는 그대로 남습니다. 공유 GitHub App은 제거되지 않습니다. 삭제 후 다시 로그인하면 비어 있는 새 DiffEvidence 계정이 만들어집니다.",
    p3: "계정과 연결이 끊긴 비용 기록은 90일 후, 삭제 확인 기록은 24시간 후 만료되며 매일 정리 작업에서 제거됩니다. 백업은 제공업체의 보관 설정에 따라 만료되며 즉시 지워지지 않습니다. 이전 백업을 복원하면 삭제가 자동으로 다시 적용되지 않습니다.",
    checking: "계정 확인 중…", completed: "DiffEvidence 계정과 관련 운영 데이터가 삭제되었습니다.",
    pending: "삭제가 진행 중입니다. 계정 사용이 막혀 있습니다. 진행 중인 작업이 끝나면 자동으로 다시 시도하며, 아래에서 직접 다시 시도할 수도 있습니다.",
    unauthorized: "삭제를 요청하거나 대기 중인 요청을 확인하려면 DiffEvidence에 사용한 GitHub 계정으로 로그인하세요.",
    shared: "이 작업공간에는 다른 회원이 있습니다. 그들의 데이터까지 지워지므로 개인 계정 삭제를 할 수 없습니다.",
    unavailable: "지금은 계정 삭제를 할 수 없습니다. 완료가 확인되지 않았습니다. 잠시 후 다시 시도하세요.",
    confirm: "확인하려면 DELETE를 입력하세요", deleting: "삭제 중…", delete: "계정 영구 삭제", retrying: "다시 시도 중…", retry: "삭제 다시 시도", checkAgain: "상태 다시 확인", continue: "GitHub로 계속하기", signInFailed: "GitHub 로그인을 시작하지 못했습니다."
  }
} as const;

export default function AccountDeletionPanel({ request, signIn, onCompleted, language: languageProp }: {
  request: (remove: boolean) => Promise<DeletionResult>;
  signIn: () => Promise<void>;
  onCompleted?: () => void;
  /** Omitted: the app-wide language chosen on this device (read after mount, so server and first render agree). */
  language?: "en" | "ko";
}) {
  const [deviceLanguage, setDeviceLanguage] = useState<AppLanguage>("en");
  useEffect(() => {
    if (languageProp) return;
    setDeviceLanguage(readAppLanguage());
    return onAppLanguageChange(setDeviceLanguage);
  }, [languageProp]);
  const language = languageProp ?? deviceLanguage;
  const t = COPY[language === "ko" ? "ko" : "en"];
  const [status, setStatus] = useState<DeletionStatus>();
  const [confirmation, setConfirmation] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    let cancelled = false;
    void request(false).then(result => {
      if (cancelled) return;
      setStatus(result.status);
      if (result.status === "completed") onCompleted?.();
    }).catch(() => { if (!cancelled) setStatus("unavailable"); });
    return () => { cancelled = true; };
  }, [request, onCompleted]);
  async function run(remove: boolean) {
    setBusy(true); setError("");
    try {
      const result = await request(remove);
      setStatus(result.status);
      if (result.status === "completed") onCompleted?.();
    } catch { setError(t.resultUnknown); }
    finally { setBusy(false); }
  }
  return <section className="account-deletion-panel" lang={language === "ko" ? "ko" : undefined}>
    <h1>{t.title}</h1>
    <p>{t.p1}</p>
    <p>{t.p2}</p>
    <p>{t.p3}</p>
    {!status && !error ? loadingState(t.checking, "block") : null}
    <div role="status" aria-live="polite">
      {status === "completed" && <p>{t.completed}</p>}
      {status === "pending" && <p>{t.pending}</p>}
      {status === "unauthorized" && <p>{t.unauthorized}</p>}
      {status === "shared_workspace" && <p>{t.shared}</p>}
      {status === "unavailable" && <p>{t.unavailable}</p>}
      {error && <p role="alert">{error}</p>}
    </div>
    {status === "ready" && <form onSubmit={event => { event.preventDefault(); if (confirmation === "DELETE") void run(true); }}>
      <label>{t.confirm}<input value={confirmation} autoComplete="off" onChange={event => setConfirmation(event.target.value)} /></label>
      <button type="submit" className="is-danger" disabled={busy || confirmation !== "DELETE"}>{busy ? t.deleting : t.delete}</button>
    </form>}
    {status === "pending" && <button className="is-danger" disabled={busy} onClick={() => void run(true)}>{busy ? t.retrying : t.retry}</button>}
    {status === "unavailable" && <button disabled={busy} onClick={() => void run(false)}>{t.checkAgain}</button>}
    {status === "unauthorized" && <button disabled={busy} onClick={() => { setBusy(true); void signIn().catch(() => setError(t.signInFailed)).finally(() => setBusy(false)); }}>{t.continue}</button>}
  </section>;
}
