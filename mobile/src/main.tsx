import React from 'react';
import { createRoot } from 'react-dom/client';
import { MobileEntry } from './MobileEntry';
import { storeReviewDemoEnabled } from '../../src/lib/store-review-demo';
import '../../src/app/globals.css';
import '../../src/app/reading-workspace.css';
import './style.css';

declare const __PUBLIC_URLS__: { privacy: string; deletion: string };
const apiOrigin = (import.meta.env.VITE_AGENTPROOF_API_URL as string | undefined)?.replace(/\/$/, '') ?? '';
createRoot(document.getElementById('root')!).render(<React.StrictMode><MobileEntry publicUrls={__PUBLIC_URLS__} apiOrigin={apiOrigin} reviewDemoEnabled={storeReviewDemoEnabled(import.meta.env.VITE_AGENTPROOF_STORE_REVIEW_DEMO_ENABLED)} /></React.StrictMode>);
