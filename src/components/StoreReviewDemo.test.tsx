import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, expect, it, vi } from 'vitest';
import { StoreReviewDemo } from './StoreReviewDemo';
import { PrivacyPolicy } from './PrivacyPolicy';

afterEach(() => vi.unstubAllGlobals());
it('reuses the saved report renderer without auth, network, mutation or storage controls', () => {
  const network = vi.fn(() => { throw Error('network forbidden'); });
  vi.stubGlobal('fetch', network); vi.stubGlobal('localStorage', { getItem: network, setItem: network });
  const html = renderToStaticMarkup(<StoreReviewDemo />);
  expect(html).toContain('Sample evidence report'); expect(html).toContain('report-purpose-table');
  expect(html).toContain('Fictional sample'); expect(html).toContain('Read only'); expect(html).toContain('src/uploads/retry.ts');
  expect(html).toContain('Checks not recorded');
  // A location without the reader or GitHub opens its full path from the chip; no "Path" control or page-level how-to text.
  expect(html).toMatch(/<summary class="report-ref-location"[^>]*>.*?<\/summary><code translate="no">src\/uploads\/retry\.ts<\/code>/);
  expect(html).not.toMatch(/<summary>Path<\/summary>|Expand the report row|This bundled saved-report sample/); expect(html).toContain('href="/privacy"');
  expect(html).not.toMatch(/<form|href="https?:|Generate report|Enable notifications|Permanently delete/);
  expect(network).not.toHaveBeenCalled();
});
it('publishes both languages, confirmed operator/contact/date and a usable deletion link without placeholders', () => {
  const html = renderToStaticMarkup(<PrivacyPolicy />);
  for (const text of ['lang="ko"', 'lang="en"', '개인정보처리방침', 'Privacy Policy', 'Renggyu', 'mailto:wjdrb3434@gmail.com', '2026-11-16', 'href="/privacy"', 'href="/account/delete"', '30일 이내', 'within 30 days', 'Production']) expect(html).toContain(text);
  expect(html).not.toMatch(/Draft|NOT CONFIRMED|information still required|\[[A-Z ]+\]/);
});
it('grounds provider retention and training qualifications in direct official links', () => {
  const html = renderToStaticMarkup(<PrivacyPolicy />);
  for (const url of ['https://developers.openai.com/api/docs/guides/your-data', 'https://openai.com/policies/services-agreement/', 'https://supabase.com/kb/faqs/platform/free-plan-backups', 'https://supabase.com/docs/guides/platform/backups']) expect(html).toContain(`href="${url}"`);
  for (const text of ['OpenAI (United States)', 'unless the customer explicitly agrees', 'up to 30 days', 'does not guarantee OpenAI Zero Data Retention', 'automatic backups are not provided on the Free plan', '24 hours', '90-day', 'seven-day', 'Shared workspaces']) expect(html).toContain(text);
});
it('keeps native public policy and deletion links on the configured API origin', () => {
  const html = renderToStaticMarkup(<PrivacyPolicy publicOrigin="https://preview.example/" onBack={() => undefined} />);
  expect(html).toContain('href="https://preview.example/privacy"');
  expect(html).toContain('href="https://preview.example/account/delete"');
  expect(html).not.toMatch(/agentproof-pearl|capacitor:\/\/|localhost/);
});
