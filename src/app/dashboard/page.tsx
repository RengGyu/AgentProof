import { isPreviewDemoEnabled } from "@/lib/github-dashboard-view-model";
import { PublicGitHubDashboard } from "@/components/PublicGitHubDashboard";

export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ installation?: string; githubApp?: string; login?: string; demo?: string }> }) {
  const params = await searchParams;
  return <PublicGitHubDashboard installationId={params.installation} githubAppResult={params.githubApp} loginResult={params.login} previewDemoEnabled={isPreviewDemoEnabled(process.env.VERCEL_ENV === "preview", params.demo)} />;
}
