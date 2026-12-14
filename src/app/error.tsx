"use client";
import { ErrorNotice } from "@/components/ErrorNotice";

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <ErrorNotice kind="error" onRetry={reset} />;
}
