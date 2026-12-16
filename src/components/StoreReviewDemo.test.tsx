import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, expect, it, vi } from 'vitest';
import { StoreReviewDemo } from './StoreReviewDemo';
import { PrivacyPolicy } from './PrivacyPolicy';
import { TermsOfService } from './TermsOfService';
import { WorkspaceSignIn } from './WorkspaceSignIn';

afterEach(() => vi.unstubAllGlobals());
it('reuses the saved report renderer without auth, network, mutation or storage controls', () => {
  const network = vi.fn(() => { throw Error('network forbidden'); });
  vi.stubGlobal('fetch', network); vi.stubGlobal('localStorage', { getItem: network, setItem: network });
  const html = renderToStaticMarkup(<StoreReviewDemo />);
  expect(html).toContain('Sample evidence report'); expect(html).toContain('report-purpose-table');
  expect(html).toContain('Fictional sample'); expect(html).toContain('Read only'); expect(html).toContain('src/api/analyze.ts'); expect(html).toContain('<h2>PR #27</h2>'); expect(html).toContain('Add per-account analysis limits');
  expect(html).toContain('Checks not recorded');
  // A location without the reader or GitHub opens its full path from the chip; no "Path" control or page-level how-to text.
  expect(html).toMatch(/<summary class="report-ref-location"[^>]*>.*?<\/summary><code translate="no">src\/limits\/quota\.ts<\/code>/);
  expect(html).not.toMatch(/<summary>Path<\/summary>|Expand the report row|This bundled saved-report sample/); expect(html).toContain('href="/privacy"');
  expect(html).not.toMatch(/<form|href="https?:|Generate report|Enable notifications|Permanently delete/);
  expect(network).not.toHaveBeenCalled();
});
it.each([['en', ['Sample evidence report', 'Fictional sample · Read only', 'Source aligned', 'Source aligned · 1 condition not confirmed', 'Needs confirmation', 'Conflicts', 'Where options.repeatWindowMs gets its default']],
  ['ko', ['샘플 근거 보고서', '가상 샘플 · 읽기 전용', '코드 일치', '코드 일치 · 조건 1개 미확인', '확인 필요', '불일치', 'options.repeatWindowMs의 기본값이 어디서 정해지고 10분인지', '계정별 분석 횟수 제한 추가']]] as const)('renders the %s sample on the saved-report renderer with every verdict kind', (locale, texts) => {
  const html = renderToStaticMarkup(<StoreReviewDemo locale={locale} />);
  for (const text of texts) expect(html).toContain(text);
  expect(html.match(/class="report-row-toggle [^"]*state-(fit|core|check|conflict)"/g)?.map(m => m.match(/state-(\w+)/)![1])).toEqual(['fit', 'fit', 'check', 'conflict']);
  expect(html).toContain('report-purpose-row-context note-condition state-fit');
  // The top counts keep the promoted row apart from the fully confirmed one; each count is a closed toggle and no row list shows at first.
  const counts = html.match(/<p class="report-verdict-counts"[\s\S]*?<\/p>/)![0].replace(/<[^>]+>/g, '|').split('|').filter(s => s.trim());
  expect(counts).toEqual(locale === 'ko' ? ['전체 ', '4', '불일치 ', '1', '확인 필요 ', '1', '조건 미확인 ', '1', '코드 일치 ', '1'] : ['All ', '4', 'Conflicts ', '1', 'Needs confirmation ', '1', 'Conditions open ', '1', 'Source aligned ', '1']);
  expect(html.match(/<button type="button" class="report-count-toggle" aria-pressed="false"/g)).toHaveLength(4);expect(html).toContain('<button type="button" class="report-count-toggle" aria-pressed="true">');
  expect(html).not.toContain('report-check-number');
});
it('publishes both languages, confirmed operator/contact/date and a usable deletion link without placeholders', () => {
  const html = renderToStaticMarkup(<PrivacyPolicy />);
  for (const text of ['lang="ko"', 'lang="en"', '개인정보처리방침', 'Privacy Policy', 'Renggyu', 'mailto:wjdrb3434@gmail.com', '2026-11-16', 'href="/privacy"', 'href="/account/delete"', '30일 이내', 'within 30 days']) expect(html).toContain(text);
  expect(html).not.toMatch(/Draft|NOT CONFIRMED|information still required|\[[A-Z ]+\]/);
});
it('discloses what a problem report collects and when it is removed, in both languages', () => {
  const html = renderToStaticMarkup(<PrivacyPolicy />);
  for (const text of ['보고서 ID, 행 ID, 신고 당시 표시된 판정', '500자 이내', '소스 코드와 PR 본문을 신고에 복사하지 않습니다', '신고 기록은 계정 삭제 시 함께 삭제', 'the report ID, row ID, the verdict shown at that time', 'up to 500 characters', 'Source code and PR text are not copied', 'Problem reports you send are removed on account deletion']) expect(html).toContain(text);
});
it('states that the mobile sign-in is kept in device secure storage and erased on sign-out, in both languages', () => {
  const html = renderToStaticMarkup(<PrivacyPolicy />);
  for (const text of ['기기 보안 저장소(Android Keystore 키로 암호화, iOS 키체인)', '로그아웃·계정 삭제 시', 'device&#x27;s secure storage (encrypted with an Android Keystore key, or the iOS Keychain)', 'erases them from the device on sign-out, account deletion']) expect(html).toContain(text);
  expect(html).not.toMatch(/메모리에만|process memory only|restarting the app requires sign-in/);
});
it('grounds provider retention and training qualifications in direct official links', () => {
  const html = renderToStaticMarkup(<PrivacyPolicy />);
  for (const url of ['https://platform.claude.com/docs/en/manage-claude/api-and-data-retention', 'https://supabase.com/kb/faqs/platform/free-plan-backups', 'https://supabase.com/docs/guides/platform/backups']) expect(html).toContain(`href="${url}"`);
  for (const text of ['Claude API of Anthropic (United States)', 'never used for model training without express permission', 'up to 2 years', 'does not guarantee Anthropic Zero Data Retention', 'Anthropic (미국)의 Claude API', 'automatic backups are not provided on the Free plan', '24 hours', '90-day', 'seven-day', 'Shared workspaces']) expect(html).toContain(text);
  // E85: OpenAI appears only in the dated change notes, not as a current processor.
  expect(html.match(/OpenAI/g)).toHaveLength(2);
});
it('links the terms page from the privacy page and publishes the draft terms in both languages', () => {
  expect(renderToStaticMarkup(<PrivacyPolicy />)).toContain('href="/terms"');
  expect(renderToStaticMarkup(<PrivacyPolicy publicOrigin="https://preview.example/" />)).toContain('href="https://preview.example/terms"');
  const html = renderToStaticMarkup(<TermsOfService />);
  for (const text of ['lang="ko"', 'lang="en"', '이용약관', 'Terms of Service', 'Renggyu', 'mailto:wjdrb3434@gmail.com', 'href="/privacy"', 'href="/account/delete"', '보증하지 않습니다', 'not guaranteed', '자동화된 대량 요청', 'automated mass requests', '서비스가 중단되거나 종료', 'paused or ended']) expect(html).toContain(text);
  expect(html).not.toMatch(/\[[A-Z ]+\]/);
});
it('keeps native public policy and deletion links on the configured API origin', () => {
  const html = renderToStaticMarkup(<PrivacyPolicy publicOrigin="https://preview.example/" onBack={() => undefined} />);
  expect(html).toContain('href="https://preview.example/privacy"');
  expect(html).toContain('href="https://preview.example/account/delete"');
  expect(html).not.toMatch(/agentproof-pearl|capacitor:\/\/|localhost/);
});
it('shows the terms link on the sign-in screen on the web and in the app', () => {
  const sign = (props: Partial<Parameters<typeof WorkspaceSignIn>[0]>) => renderToStaticMarkup(<WorkspaceSignIn message="" onSignIn={async () => undefined} {...props} />);
  expect(sign({})).toContain('<a href="/terms">Terms of service</a>');
  // In the app (onPrivacy set) the link stays; the signed-in shell opens a relative /terms link in the browser, the pre-login entry passes the web origin.
  expect(sign({ onPrivacy: () => undefined })).toContain('<a href="/terms">Terms of service</a>');
  expect(sign({ onPrivacy: () => undefined, publicOrigin: 'https://preview.example/' })).toContain('<a href="https://preview.example/terms">Terms of service</a>');
});
