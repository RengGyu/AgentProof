import { connectMobileInstallationRepository, listMobileInstallationRepositories } from "@/lib/workspace-server/github-onboarding";
export function GET(request: Request) { return listMobileInstallationRepositories(request); }
export function POST(request: Request) { return connectMobileInstallationRepository(request); }
