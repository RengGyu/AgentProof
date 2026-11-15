import { notFound } from 'next/navigation';
import { StoreReviewDemo } from '@/components/StoreReviewDemo';
import { storeReviewDemoEnabled } from '@/lib/store-review-demo';

export const dynamic = 'force-dynamic';
export default function ReviewDemoPage() {
  if (!storeReviewDemoEnabled(process.env.AGENTPROOF_STORE_REVIEW_DEMO_ENABLED)) notFound();
  return <StoreReviewDemo />;
}
