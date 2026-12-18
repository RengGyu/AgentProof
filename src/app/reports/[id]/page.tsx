import Link from "next/link";
import { headers } from "next/headers";
import { resolveTenantAuthAccess } from "@/lib/tenant-auth";
import { ReportView } from "@/components/ReportView";
import { AppLanguageText } from "@/components/AppLanguageText";
import { uiText } from "@/lib/ui-text";
import { getSavedReport, getSavedReportStoreStatus, SavedReportStoreError } from "@/lib/server-report-store";

interface SavedReportPageProps {
  params: Promise<{ id: string }>;
  searchParams?: Promise<{ key?: string; reportKey?: string }>;
}

export default async function SavedReportPage({ params, searchParams }: SavedReportPageProps) {
  const { id } = await params;
  const query = await searchParams;
  const key = query?.key ?? query?.reportKey;
  let saved;

  try {
    const production = process.env.NODE_ENV === "production";
    const access = production || !key ? await resolveTenantAuthAccess({ cookieHeader: (await headers()).get("cookie") }) : null;
    const tenantId = access?.authorized ? access.tenantId : undefined;
    saved = production && !tenantId ? null : await getSavedReport(id, production ? { tenantId } : key ? { accessToken: key.slice(0, 200) } : tenantId ? { tenantId } : {});
    if (production && saved?.tenantId !== tenantId) saved = null;
  } catch (error) {
    if (error instanceof SavedReportStoreError) {
      saved = null;
    } else {
      throw error;
    }
  }

  const status = getSavedReportStoreStatus();

  if (!saved) {
    return (
      <main className="shared-layout">
        <section className="panel empty-state">
          <h1><AppLanguageText en="Report unavailable" ko="보고서를 열 수 없음" /></h1>
          <p><AppLanguageText en="This saved report was not found, expired, or is temporarily unavailable." ko="저장된 보고서가 없거나, 만료되었거나, 잠시 사용할 수 없습니다." /></p>
          <Link className="button primary" href="/">
            <AppLanguageText en="Open DiffEvidence" ko="DiffEvidence 열기" />
          </Link>
        </section>
      </main>
    );
  }

  return (
    <main className="shared-layout">
      <div className="notice">
        {saved.report.authenticity?.trust === "verified_agentproof"
          ? <AppLanguageText en="Server-verified DiffEvidence summary." ko="서버가 검증한 DiffEvidence 요약입니다." />
          : <AppLanguageText en="Imported / unverified summary. Do not treat it as a server-verified DiffEvidence artifact." ko="가져온 요약이며 검증되지 않았습니다. 서버가 검증한 DiffEvidence 보고서로 다루지 마세요." />} <AppLanguageText en={status.durabilityWarning} ko={uiText(status.durabilityWarning, "ko")} /> {saved.expiresAt ? <AppLanguageText en={`Expires at ${saved.expiresAt}.`} ko={`${saved.expiresAt}에 만료됩니다.`} /> : <AppLanguageText en="Retained until report or account deletion." ko="보고서나 계정을 삭제할 때까지 보관됩니다." />}
      </div>
      <ReportView report={saved.report} mode="summary" />
    </main>
  );
}
