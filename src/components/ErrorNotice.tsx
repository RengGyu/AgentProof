import type { ReactNode } from "react";

const COPY = {
  ko: { error: { title: "문제가 생겼습니다", body: "잠시 후 다시 시도해 주세요. 계속되면 아래 이메일로 알려 주세요." }, retry: "다시 시도", home: "처음으로" },
  en: { error: { title: "Something went wrong", body: "Please try again in a moment. If it keeps happening, email us at the address below." }, retry: "Try again", home: "Back to start" }
} as const;

/** Calm, short error screen in Korean and English (the app has no per-user locale switch; public pages such as /privacy show both).
 *  Never shows the error message or a stack trace. */
export function ErrorNotice({ kind, onRetry }: { kind: "error" | "notFound"; onRetry?: () => void }): ReactNode {
  // A mistyped address gets only the code and one line in each language: no links back into the product.
  if (kind === "notFound") return <main className="github-dashboard store-information error-notice">
    <h1>404</h1>
    <p lang="ko">페이지를 찾을 수 없습니다.</p>
    <p lang="en">This page could not be found.</p>
  </main>;
  return <main className="github-dashboard store-information error-notice">
    {(["ko", "en"] as const).map(lang => <section key={lang} lang={lang} aria-labelledby={`error-${lang}-title`}>
      <h1 id={`error-${lang}-title`}>{COPY[lang].error.title}</h1>
      <p>{COPY[lang].error.body}</p>
      <div className="store-information-links">
        {onRetry ? <button type="button" className="dashboard-primary-action" onClick={onRetry}>{COPY[lang].retry}</button> : null}
        <a className="dashboard-secondary-action" href="/">{COPY[lang].home}</a>
      </div>
    </section>)}
    <p><a href="mailto:wjdrb3434@gmail.com">wjdrb3434@gmail.com</a></p>
  </main>;
}
