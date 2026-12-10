// Dev-only: mounts the real saved-report reader (QuickSummaryPanel) inside the same dashboard and native-shell
// wrappers the phone app uses, for one stored report read from disk. Requests never leave the page.
import { createRoot } from "react-dom/client";
import { useState, type ReactElement } from "react";
import { QuickSummaryPanel } from "@/components/PublicGitHubDashboard";
import { RepositoryPullRequestWorkspace } from "@/components/RepositoryCommitBrowser";
import { StoreReviewDemo } from "@/components/StoreReviewDemo";
import { WorkspaceSignIn } from "@/components/WorkspaceSignIn";
import { PrivacyPolicy } from "@/components/PrivacyPolicy";
import AccountDeletionPanel from "@/components/AccountDeletionPanel";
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

// screen=shelf: the PR list with one analysis running on the server (lang=ko|en), to see the progress shelf.
const head = "a".repeat(40);
const job = { id: "00000000-0000-4000-8000-000000000007", revision: 1, updatedAt: new Date().toISOString(), repositoryId: 9, pullRequestNumber: 7, headSha: head, status: "running" };
const shelfRuntime = { ...runtime, request: async (path: string) => path.includes("pull-requests") ? Response.json({ pullRequests: [{ number: 7, title: "Make PR reports readable on a phone", state: "open", headSha: head }, { number: 8, title: "Older PR", state: "closed", headSha: "b".repeat(40) }] })
  : path.includes("/reports?") ? Response.json({ reports: [], jobs: [job], hasMore: false, nextOffset: null })
  : path.startsWith("/api/dashboard/analyze?") ? Response.json({ job }) : new Response("{}", { status: 503 }) } as unknown as WorkspaceClient;
// Pre-login screens of a store-review build, as MobileEntry mounts them (welcome, sample, privacy, deletion).
const preLogin: Record<string, () => ReactElement> = {
  welcome: () => <WorkspaceSignIn message="" onSignIn={async () => undefined} onReviewDemo={() => undefined} onPrivacy={() => undefined} />,
  demo: () => <StoreReviewDemo locale={params.get("lang") === "ko" ? "ko" : "en"} onExit={() => undefined} onPrivacy={() => undefined} />,
  privacy: () => <PrivacyPolicy publicOrigin="https://diffevidence.example" onBack={() => undefined} />,
  deletion: () => <><nav className="native-navigation"><button className="dashboard-secondary-action">Back</button></nav><AccountDeletionPanel request={async () => ({ status: "unauthorized" })} signIn={async () => undefined} /></>
};
const screen = params.get("screen") ?? "";
if (preLogin[screen]) {
  createRoot(document.getElementById("root")!).render(<div className="native-shell">{preLogin[screen]()}</div>);
} else if (screen === "shelf") {
  createRoot(document.getElementById("root")!).render(<div className="native-shell"><section className="github-dashboard"><main className="dashboard-canvas"><div className="dashboard-history-layout"><div id="dashboard-pr-list" className="dashboard-pr-browser">
    <RepositoryPullRequestWorkspace runtime={shelfRuntime} repositoryId={9} repositoryFullName="owner/repo" reportLanguage={params.get("lang") === "ko" ? "ko" : "en"} onOpenReport={() => undefined} onGeneratedReport={() => undefined} />
  </div></div></main></section></div>);
} else fetch(`/${run}.report.json`).then(r => r.json()).then((stored: Record<string, unknown>) => {
  const detail = { id: `harness-${run}`, pullRequestNumber: Number(run.replace(/\D/g, "")) || 1, freshness: "current", createdAt: "2026-12-10T00:00:00Z",
    report: { requirements: [], testing: { ciStatus: "unknown", lintStatus: "unknown", typecheckStatus: "unknown" }, ...stored } } as unknown as DashboardReportDetail;
  createRoot(document.getElementById("root")!).render(<Screen detail={detail} />);
  document.documentElement.dataset.ready = "1";
});
