import type { Metadata } from "next";
import { HomeVisitCount } from "@/components/HomeVisitCount";
import { PublicGitHubEntry } from "@/components/PublicGitHubEntry";
import { storeReviewDemoEnabled } from "@/lib/store-review-demo";

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { alternates: { canonical: "/" } };

export default function Home() {
  return <>
    {process.env.VERCEL_ENV === "production" ? <HomeVisitCount /> : null}
    <PublicGitHubEntry previewDemoAvailable={process.env.VERCEL_ENV === "preview"} storeReviewDemoAvailable={storeReviewDemoEnabled(process.env.AGENTPROOF_STORE_REVIEW_DEMO_ENABLED)} />
  </>;
}
