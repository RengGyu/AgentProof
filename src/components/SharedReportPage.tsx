"use client";

import { AlertTriangle, ShieldCheck } from "lucide-react";
import { useEffect, useState } from "react";
import { ReportView } from "@/components/ReportView";
import { decodeSharedReport } from "@/lib/report-share";
import type { VerificationReport } from "@/lib/types";
import { useAppLanguage } from "./AppLanguageText";
import { loadingState } from "./loading-state";

const COPY = {
  en: { notFound: "Shared report payload was not found.", openFailed: "Shared report payload could not be opened.", unverified: "Imported / unverified portable summary. It is not a server-verified DiffEvidence artifact and omits raw evidence.", unavailable: "Shared report unavailable", opening: "Opening shared report…" },
  ko: { notFound: "공유된 보고서 내용을 찾지 못했습니다.", openFailed: "공유된 보고서를 열지 못했습니다.", unverified: "가져온 요약이며 검증되지 않았습니다. 서버가 검증한 DiffEvidence 보고서가 아니며 원본 근거는 빠져 있습니다.", unavailable: "공유된 보고서를 열 수 없음", opening: "공유된 보고서 여는 중…" }
} as const;

export function SharedReportPage() {
  const [report, setReport] = useState<VerificationReport | null>(null);
  const t = COPY[useAppLanguage()];
  const [error, setError] = useState<"notFound" | "openFailed" | null>(null);

  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.hash.replace(/^#/, ""));
      const payload = params.get("report");

      if (!payload) {
        setError("notFound");
        return;
      }

      setReport(decodeSharedReport(payload));
    } catch {
      setError("openFailed");
    }
  }, []);

  return (
    <main className="app-shell">
      <header className="topbar">
        <div className="brand">
          <div className="brand-mark" aria-hidden="true">
            <ShieldCheck size={18} />
          </div>
          <span>DiffEvidence</span>
        </div>
      </header>
      <div className="shared-layout">
        {report ? (
          <>
            <div className="notice" role="status">
              {t.unverified}
            </div>
            <ReportView report={report} mode="summary" />
          </>
        ) : !error ? loadingState(t.opening) : (
          <section className="panel empty-state">
            <div>
              <AlertTriangle size={36} />
              <h1>{t.unavailable}</h1>
              <p>{t[error]}</p>
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
