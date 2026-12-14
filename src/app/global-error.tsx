"use client";

/** Last-resort screen when the root layout itself fails. It replaces the layout, so it carries its own minimal styles
 *  and shows no error details. */
export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <html lang="ko">
    <body style={{ margin: 0, fontFamily: "system-ui, sans-serif", lineHeight: 1.6, color: "#1f2328", background: "#fff" }}>
      <main style={{ maxWidth: 640, margin: "0 auto", padding: 24 }}>
        <section lang="ko">
          <h1 style={{ fontSize: 24 }}>문제가 생겼습니다</h1>
          <p>잠시 후 다시 시도해 주세요.</p>
        </section>
        <section lang="en">
          <h1 style={{ fontSize: 24 }}>Something went wrong</h1>
          <p>Please try again in a moment.</p>
        </section>
        <button type="button" onClick={reset} style={{ minHeight: 44, padding: "0 16px", fontSize: 16 }}>다시 시도 / Try again</button>
      </main>
    </body>
  </html>;
}
