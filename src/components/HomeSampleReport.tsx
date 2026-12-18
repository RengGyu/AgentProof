"use client";

import { useEffect, useState, type ReactNode } from "react";
import { onAppLanguageChange, readAppLanguage, type AppLanguage } from "@/lib/app-language";

/* Fictional sample: every name, line and status below is illustrative, not output from a repository. */
type SampleLine = { n: number; text: string; cited: boolean };
const lines = (start: number, from: number, to: number, source: string[]): SampleLine[] => source.map((text, index) => ({ n: start + index, text, cited: start + index >= from && start + index <= to }));
const SAMPLE_FILES = {
  change: { path: "upload.ts", range: "40–58", lines: lines(38, 40, 58, [
    "",
    "// Retry with a growing delay.",
    "export async function retry(file, n = 0) {",
    "  try {",
    "    return await send(file);",
    "  } catch (error) {",
    "    if (n >= MAX_RETRIES) throw error;",
    "    await wait(BASE_MS * 2 ** n);",
    "    return retry(file, n + 1);",
    "  }",
    "}",
    "",
    "const MAX_RETRIES = 3;",
    "const BASE_MS = 250;",
    "",
    "function wait(ms: number) {",
    "  return new Promise((done) =>",
    "    setTimeout(done, ms));",
    "}",
    "",
    "export { retry as uploadWithRetry };",
    "",
  ]) },
  test: { path: "upload.test.ts", range: "12–30", lines: lines(11, 12, 30, [
    "",
    "it(\"stops after 3 tries\", async () => {",
    "  mockSend.failTimes(4, \"offline\");",
    "  const result = uploadWithRetry(blob);",
    "  await runTimers();",
    "  await expect(result)",
    "    .rejects.toThrow(\"offline\");",
    "  expect(mockSend.calls).toBe(4);",
    "});",
    "",
    "it(\"waits longer each try\", async () => {",
    "  mockSend.failTimes(2, \"timeout\");",
    "  await uploadWithRetry(blob);",
    "  expect(mockSend.delays)",
    "    .toEqual([250, 500]);",
    "});",
    "",
    "afterEach(() => mockSend.reset());",
    "",
    "",
  ]) },
} as const;
type SampleKey = keyof typeof SAMPLE_FILES;

const TOKEN = /(\/\*\*.*\*\/|\/\/.*$)|("[^"]*")|\b(export|async|function|try|return|await|catch|if|throw|const|new|test)\b|\b(\d+)\b/g;
function highlight(text: string): ReactNode[] {
  const parts: ReactNode[] = []; let last = 0; let match: RegExpExecArray | null;
  TOKEN.lastIndex = 0;
  while ((match = TOKEN.exec(text))) {
    if (match.index > last) parts.push(text.slice(last, match.index));
    const kind = match[1] ? "comment" : match[2] ? "string" : match[3] ? "keyword" : "number";
    parts.push(<span key={match.index} className={`tok-${kind}`}>{match[0]}</span>);
    last = match.index + match[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return parts;
}

/** Sample labels and sentences in the app language; code, paths and numbers stay as they are. */
const SAMPLE_COPY = {
  en: { caption: "Sample report · Fictional repository", title: "Retry failed uploads", change: "Change", changeText: "Retry failed uploads up to 3 times, waiting longer between attempts.", test: "Test expectation", testText: "Expects the original error when retries run out.", interpretation: "Model interpretation", fits: "Fits", passed: "Passed", lines: (range: string) => `lines ${range}`, showSample: (path: string, range: string) => `Show sample ${path} lines ${range}`, sampleCode: (path: string, range: string) => `Sample code: ${path} lines ${range}` },
  ko: { caption: "예시 보고서 · 가상 저장소", title: "실패한 업로드 다시 시도", change: "변경", changeText: "실패한 업로드를 최대 3번, 시도할 때마다 더 오래 기다리며 다시 보냅니다.", test: "테스트 기대", testText: "재시도를 모두 쓰면 원래 오류를 그대로 내는지 확인합니다.", interpretation: "AI 해석", fits: "코드 일치", passed: "통과", lines: (range: string) => `${range}번 줄`, showSample: (path: string, range: string) => `예시 ${path} ${range}번 줄 보기`, sampleCode: (path: string, range: string) => `예시 코드: ${path} ${range}번 줄` }
} as const;

/** The report's shape: each explanation sits on its code reference; choosing a reference shows that sample excerpt.
 *  language: omitted, the app language chosen on this device (read after mount, so server and first render agree). */
export function HomeSampleReport({ language: languageProp }: { language?: AppLanguage } = {}) {
  const [deviceLanguage, setDeviceLanguage] = useState<AppLanguage>("en");
  useEffect(() => {
    if (languageProp) return;
    setDeviceLanguage(readAppLanguage());
    return onAppLanguageChange(setDeviceLanguage);
  }, [languageProp]);
  const language = languageProp ?? deviceLanguage;
  const t = SAMPLE_COPY[language === "ko" ? "ko" : "en"];
  const [selected, setSelected] = useState<SampleKey>("change");
  const [switched, setSwitched] = useState(false);
  const file = SAMPLE_FILES[selected];
  const ref = (key: SampleKey) => <button type="button" className="front-sample-ref" aria-pressed={selected === key} aria-label={t.showSample(SAMPLE_FILES[key].path, SAMPLE_FILES[key].range)} onClick={() => { setSelected(key); setSwitched(true); }}><code>{SAMPLE_FILES[key].path}:{SAMPLE_FILES[key].range}</code></button>;
  return <figure className="front-sample" aria-labelledby="front-sample-caption" lang={language === "ko" ? "ko" : undefined}>
    <figcaption id="front-sample-caption" className="front-sample-bar"><span>{t.caption}</span></figcaption>
    <div className="front-sample-panes">
      <div className="front-sample-report">
        <p className="front-sample-pr">PR #128</p>
        <p className="front-sample-title">{t.title}</p>
        <div className={`front-sample-claim${selected === "change" ? " is-selected" : ""}`}>
          <p className="front-sample-label">{t.change}</p>
          <p>{t.changeText}</p>
          {ref("change")}
        </div>
        <div className={`front-sample-claim${selected === "test" ? " is-selected" : ""}`}>
          <p className="front-sample-label">{t.test}</p>
          <p>{t.testText}</p>
          {ref("test")}
        </div>
        <dl className="front-sample-meta">
          <div><dt>{t.interpretation}</dt><dd>{t.fits}</dd></div>
          <div><dt>GitHub CI</dt><dd><i className="front-ci-dot" aria-hidden="true" />{t.passed}</dd></div>
        </dl>
      </div>
      <div className="front-sample-code" role="region" aria-label={t.sampleCode(file.path, file.range)}>
        <p className="front-code-head"><code>{file.path}</code><span>{t.lines(file.range)}</span></p>
        <pre key={selected} tabIndex={0} className={`front-code-body${switched ? " is-switched" : ""}`}><code>{file.lines.map(line => <span key={line.n} className={`front-code-line${line.cited ? " is-cited" : ""}`}><span className="front-code-n" aria-hidden="true">{line.n}</span><span>{line.text ? highlight(line.text) : " "}</span>{"\n"}</span>)}</code></pre>
      </div>
    </div>
  </figure>;
}
