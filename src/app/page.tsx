import { PublicGitHubEntry } from "@/components/PublicGitHubEntry";
import { storeReviewDemoEnabled } from "@/lib/store-review-demo";

export const dynamic = 'force-dynamic';

export default function Home() {
  return <PublicGitHubEntry previewDemoAvailable={process.env.VERCEL_ENV === "preview"} storeReviewDemoAvailable={storeReviewDemoEnabled(process.env.AGENTPROOF_STORE_REVIEW_DEMO_ENABLED)} />;
}
