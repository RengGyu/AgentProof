// Dev-only: mounts the real saved-report reader (QuickSummaryPanel) inside the same dashboard and native-shell
// wrappers the phone app uses, for one stored report read from disk. Requests never leave the page.
import { createRoot } from "react-dom/client";
import { useState } from "react";
import { QuickSummaryPanel } from "@/components/PublicGitHubDashboard";
import { toQuickSummary, type DashboardReportDetail } from "@/lib/github-dashboard-view-model";
import type { WorkspaceClient } from "@/lib/workspace-client";
import "@/app/globals.css";
import "@/app/reading-workspace.css";
import "../../../mobile/src/style.css";

const params = new URLSearchParams(location.search);
const run = params.get("run") ?? "";
// feedback=503 mimics the feedback route while its table migration is not applied (store error -> 503).
const feedbackStatus = Number(params.get("feedback") ?? 503);
const memory = new Map<string, string>();
const storage: Storage = { get length() { return memory.size; }, key: i => [...memory.keys()][i] ?? null, getItem: k => memory.get(k) ?? null, setItem: (k, v) => void memory.set(k, v), removeItem: k => void memory.delete(k), clear: () => memory.clear() };
const runtime: WorkspaceClient = {
  inPlacePrReports: true, storage, launchStorage: storage,
  request: async (path: string) => new Response(JSON.stringify(path.includes("report-feedback") ? { error: "The report could not be saved. Try again." } : { error: "offline harness" }), { status: path.includes("report-feedback") ? feedbackStatus : 503, headers: { "Content-Type": "application/json" } }),
  navigate: () => undefined, signIn: async () => undefined, connectRepository: async () => undefined
} as unknown as WorkspaceClient;

function Screen({ detail }: { detail: DashboardReportDetail }) {
  const [evidence, setEvidence] = useState(false);
  return <div className="native-shell"><section className="github-dashboard is-reading-report"><main className="dashboard-canvas">
    <header className="dashboard-topbar"><button className="dashboard-back-action" aria-label="Back">‹</button><span className="dashboard-brand">DiffEvidence</span></header>
    <div className="dashboard-repositories-view"><div className="dashboard-history-layout">
      <section className="dashboard-workspace dashboard-report-reader" id="dashboard-reports" aria-label="Report reader"><div className="dashboard-report-layout">
        <section className="dashboard-selected-report" aria-label="Selected report">
          <QuickSummaryPanel runtime={runtime} detail={detail} quickSummary={toQuickSummary(detail)} onShowDetail={() => setEvidence(v => !v)} showDetailedEvidence={evidence} demoMode={false} />
        </section>
      </div></section>
    </div></div>
  </main></section></div>;
}

fetch(`/${run}.report.json`).then(r => r.json()).then((stored: Record<string, unknown>) => {
  const detail = { id: `harness-${run}`, pullRequestNumber: Number(run.replace(/\D/g, "")) || 1, freshness: "current", createdAt: "2026-12-10T00:00:00Z",
    report: { requirements: [], testing: { ciStatus: "unknown", lintStatus: "unknown", typecheckStatus: "unknown" }, ...stored } } as unknown as DashboardReportDetail;
  createRoot(document.getElementById("root")!).render(<Screen detail={detail} />);
  document.documentElement.dataset.ready = "1";
});
