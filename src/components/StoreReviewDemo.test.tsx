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
  expect(html).toContain('Checks not recorded'); expect(html).toContain('href="/privacy"');
  expect(html).not.toMatch(/<form|href="https?:|Generate report|Enable notifications|Permanently delete/);
  expect(network).not.toHaveBeenCalled();
});
it('shows unresolved owner, contact and processors explicitly and keeps the deletion link available', () => {
  const html = renderToStaticMarkup(<PrivacyPolicy />);
  for (const text of ['DiffEvidence Privacy Policy', 'Draft', 'Operator: [NOT CONFIRMED]', 'Privacy contact: [NOT CONFIRMED]', 'Active AI processors', 'href="/account/delete"', '24 hours', '90 days', 'Shared workspaces']) expect(html).toContain(text);
});
