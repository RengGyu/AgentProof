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
it('discloses what a problem report collects and when it is removed, in both languages', () => {
  const html = renderToStaticMarkup(<PrivacyPolicy />);
  for (const text of ['보고서 ID, 행 ID, 신고 당시 표시된 판정', '500자 이내', '소스 코드와 PR 본문을 신고에 복사하지 않습니다', '신고 기록은 계정 삭제 시 함께 삭제', 'the report ID, row ID, the verdict shown at that time', 'up to 500 characters', 'Source code and PR text are not copied', 'Problem reports you send are removed on account deletion']) expect(html).toContain(text);
});
it('grounds provider retention and training qualifications in direct official links', () => {
  const html = renderToStaticMarkup(<PrivacyPolicy />);
  for (const url of ['https://platform.claude.com/docs/en/manage-claude/api-and-data-retention', 'https://supabase.com/kb/faqs/platform/free-plan-backups', 'https://supabase.com/docs/guides/platform/backups']) expect(html).toContain(`href="${url}"`);
  for (const text of ['Claude API of Anthropic (United States)', 'never used for model training without express permission', 'up to 2 years', 'does not guarantee Anthropic Zero Data Retention', 'Anthropic (미국)의 Claude API', 'automatic backups are not provided on the Free plan', '24 hours', '90-day', 'seven-day', 'Shared workspaces']) expect(html).toContain(text);
  // E85: OpenAI appears only in the dated change notes, not as a current processor.
  expect(html.match(/OpenAI/g)).toHaveLength(2);
});
it('keeps native public policy and deletion links on the configured API origin', () => {
  const html = renderToStaticMarkup(<PrivacyPolicy publicOrigin="https://preview.example/" onBack={() => undefined} />);
  expect(html).toContain('href="https://preview.example/privacy"');
  expect(html).toContain('href="https://preview.example/account/delete"');
  expect(html).not.toMatch(/agentproof-pearl|capacitor:\/\/|localhost/);
});
