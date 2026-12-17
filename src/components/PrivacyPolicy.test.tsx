import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { PrivacyPolicy } from './PrivacyPolicy';

it('states a plain effective date without Preview publication or pending approval wording', () => {
  const html = renderToStaticMarkup(<PrivacyPolicy />);
  expect(html).toContain('<time dateTime="2026-11-16">2026년 11월 16일</time>');
  expect(html).toContain('<time dateTime="2026-11-16">November 16, 2026</time>');
  expect(html).not.toMatch(/Preview|승인 후|approved and published/);
});

it('states the same rolling 90-day, one-year-cap mobile session in Korean and English', () => {
  const html = renderToStaticMarkup(<PrivacyPolicy />);
  expect(html).toContain('모바일 세션은 사용할 때 갱신되는 90일 비활동 만료를 사용하며, 로그인 후 최대 1년까지 유효합니다.');
  expect(html).toContain('90일 동안 사용하지 않거나 로그인 후 1년이 지나면 다시 로그인해야 합니다.');
  expect(html).toContain('Mobile sessions use a rolling 90-day inactivity expiry, renewed when used, and are valid at most one year after sign-in.');
  expect(html).toContain('After 90 days without use, or one year after sign-in, sign-in is required again.');
  expect(html).not.toMatch(/세션 유효기간은 12시간|12시간이 지나면|valid for 12 hours|After 12 hours/);
});

it('puts an arrow back control at the top and the language switch and policy links at the very bottom', async () => {
  const { TermsOfService } = await import('./TermsOfService');
  for (const html of [renderToStaticMarkup(<PrivacyPolicy onBack={() => {}} />), renderToStaticMarkup(<TermsOfService onBack={() => {}} />)]) {
    const back = html.indexOf('class="app-back-button"');
    expect(back).toBeGreaterThan(-1);
    expect(html).toContain('aria-label="Back / 뒤로"');
    expect(html).not.toMatch(/>Back \/ 뒤로</);
    expect(back).toBeLessThan(html.indexOf('<h1>'));
    const links = html.indexOf('class="store-information-links"');
    expect(links).toBeGreaterThan(html.lastIndexOf('</section>'));
    expect(html.indexOf('>한국어<')).toBeGreaterThan(links);
    expect(html.indexOf('>English<')).toBeGreaterThan(links);
    expect(html.endsWith('</nav></main>')).toBe(true);
  }
});

it('shows only the chosen language in the app, with the switch at the bottom', async () => {
  const { TermsOfService } = await import('./TermsOfService');
  for (const [html, ko, en] of [
    [renderToStaticMarkup(<PrivacyPolicy onBack={() => {}} language="ko" onLanguage={() => {}} />), 'id="privacy-ko"', 'id="privacy-en"'],
    [renderToStaticMarkup(<TermsOfService onBack={() => {}} language="ko" onLanguage={() => {}} />), 'id="terms-ko"', 'id="terms-en"']
  ] as const) {
    expect(html).toContain(ko); expect(html).not.toContain(en); expect(html).not.toContain('<h1>');
    expect(html).toMatch(/aria-pressed="true"[^>]*>한국어</);
  }
  const english = renderToStaticMarkup(<PrivacyPolicy language="en" onLanguage={() => {}} />);
  expect(english).toContain('id="privacy-en"'); expect(english).not.toContain('id="privacy-ko"');
  // The public web page (no language) keeps both texts for store reviewers.
  const web = renderToStaticMarkup(<PrivacyPolicy />);
  expect(web).toContain('id="privacy-ko"'); expect(web).toContain('id="privacy-en"');
});
