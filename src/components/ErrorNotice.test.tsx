import { expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { ErrorNotice } from './ErrorNotice';

it('shows a short bilingual error with a retry button and no error details', () => {
  const html = renderToStaticMarkup(<ErrorNotice kind="error" onRetry={() => undefined} />);
  for (const text of ['lang="ko"', 'lang="en"', '문제가 생겼습니다', 'Something went wrong', '다시 시도', 'Try again', 'href="/"']) expect(html).toContain(text);
  expect(html).not.toMatch(/stack|digest|at \S+\.(ts|js)/i);
});
it('shows only 404 and one line in each language on a not-found page, with no way back into the product', () => {
  const html = renderToStaticMarkup(<ErrorNotice kind="notFound" />);
  expect(html).toContain('404');
  expect(html).toContain('<p lang="ko">페이지를 찾을 수 없습니다.</p>');
  expect(html).toContain('<p lang="en">This page could not be found.</p>');
  expect(html).not.toContain('<button');
  expect(html).not.toContain('<a ');
});
