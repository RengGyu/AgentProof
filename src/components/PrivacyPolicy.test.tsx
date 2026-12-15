import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { PrivacyPolicy } from './PrivacyPolicy';

it('states a plain effective date without Preview publication or pending approval wording', () => {
  const html = renderToStaticMarkup(<PrivacyPolicy />);
  expect(html).toContain('<time dateTime="2026-11-16">2026년 11월 16일</time>');
  expect(html).toContain('<time dateTime="2026-11-16">November 16, 2026</time>');
  expect(html).not.toMatch(/Preview|승인 후|approved and published/);
});
