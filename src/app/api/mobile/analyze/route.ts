import { POST as analyze } from "@/lib/workspace-server/analyze";
export const maxDuration = 300;
export function POST(request: Request) { return analyze(request, "mobile"); }
