import { notFound } from 'next/navigation';
import { StoreReviewDemo } from '@/components/StoreReviewDemo';
import { storeReviewDemoEnabled } from '@/lib/store-review-demo';

export const dynamic = 'force-dynamic';
/** The same read-only sample as /review-demo, in Korean; opens only under the same explicit server setting. */
export default function ReviewDemoKoPage() {
  if (!storeReviewDemoEnabled(process.env.AGENTPROOF_STORE_REVIEW_DEMO_ENABLED)) notFound();
  return <StoreReviewDemo locale="ko" />;
}
