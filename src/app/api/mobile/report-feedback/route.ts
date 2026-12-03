import { POST as recordFeedback } from "@/lib/workspace-server/report-feedback";
export function POST(request: Request) { return recordFeedback(request, "mobile"); }
