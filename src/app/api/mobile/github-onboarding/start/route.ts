import { startMobileGitHubInstall } from "@/lib/workspace-server/github-onboarding";
export function POST(request: Request) { return startMobileGitHubInstall(request); }
