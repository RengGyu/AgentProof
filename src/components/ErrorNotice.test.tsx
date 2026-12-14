import { expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { ErrorNotice } from './ErrorNotice';

it('shows a short bilingual error with a retry button and no error details', () => {
  const html = renderToStaticMarkup(<ErrorNotice kind="error" onRetry={() => undefined} />);
  for (const text of ['lang="ko"', 'lang="en"', '문제가 생겼습니다', 'Something went wrong', '다시 시도', 'Try again', 'href="/"']) expect(html).toContain(text);
  expect(html).not.toMatch(/stack|digest|at \S+\.(ts|js)/i);
});
it('shows a not-found screen without a retry button', () => {
  const html = renderToStaticMarkup(<ErrorNotice kind="notFound" />);
  expect(html).toContain('페이지를 찾을 수 없습니다');
  expect(html).toContain('Page not found');
  expect(html).not.toContain('<button');
});
