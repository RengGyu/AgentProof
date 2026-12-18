"use client";

import Link from "next/link";
import { Github } from "lucide-react";
import { DiffEvidenceMark } from "./DiffEvidenceMark";
import { useEffect, useState } from "react";
import { HomeSampleReport } from "./HomeSampleReport";
import { useAppLanguage } from "./AppLanguageText";

/** Front-door copy in the one app language (src/lib/app-language). */
const COPY = {
  en: { signInUnavailable: "GitHub sign-in is temporarily unavailable. Please try again.", continue: "Continue with GitHub", connecting: "Connecting GitHub…", home: "DiffEvidence home", account: "Account", previewDashboard: "Preview dashboard", signIn: "Sign in", title: "Understand a pull request’s purpose and key changes.", lede: "Read a concise report with code references, related tests and GitHub CI results.", start: "Get started", step1: "Sign in with GitHub.", step2: "Connect repositories.", step3: "Choose a PR and generate its report.", privacy: "Privacy policy", terms: "Terms of service", sample: "View sample report" },
  ko: { signInUnavailable: "GitHub 로그인을 잠시 사용할 수 없습니다. 다시 시도하세요.", continue: "GitHub로 계속하기", connecting: "GitHub 연결 중…", home: "DiffEvidence 처음 화면", account: "계정", previewDashboard: "작업 화면 미리보기", signIn: "로그인", title: "PR의 목적과 핵심 변경을 한눈에 파악하세요.", lede: "코드 위치, 관련 테스트, GitHub CI 결과가 담긴 짧은 보고서를 읽으세요.", start: "시작하기", step1: "GitHub로 로그인합니다.", step2: "저장소를 연결합니다.", step3: "PR을 골라 보고서를 만듭니다.", privacy: "개인정보처리방침", terms: "이용약관", sample: "예시 보고서 보기" }
} as const;

/** The public front door: product value and sign-in, one fictional sample report, and how to start. */
export function PublicGitHubEntry({ previewDemoAvailable = false, storeReviewDemoAvailable = false }: { previewDemoAvailable?: boolean; storeReviewDemoAvailable?: boolean }) {
  const language = useAppLanguage();
  const t = COPY[language];
  const [message, setMessage] = useState<"signInUnavailable" | null>(null);
  const [pending, setPending] = useState(false);

  // A signed-in visitor belongs in the app home, not on the sign-in screen.
  useEffect(() => {
    let cancelled = false;
    fetch("/api/dashboard/session", { cache: "no-store" })
      .then(response => response.ok ? response.json() : null)
      .then(body => { if (!cancelled && body?.signedIn === true) window.location.replace("/dashboard"); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, []);

  async function continueWithGitHub() {
    setPending(true);
    setMessage(null);
    try {
      const response = await fetch("/api/auth/github/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{}"
      });
      const body = await response.json().catch(() => null);
      if (typeof body?.authorizationUrl === "string") {
        window.location.assign(body.authorizationUrl);
        return;
      }
      setMessage("signInUnavailable");
    } catch {
      setMessage("signInUnavailable");
    } finally {
      setPending(false);
    }
  }

  const signIn = (className: string, label: string = t.continue) => <button type="button" className={className} disabled={pending} aria-busy={pending} onClick={() => { void continueWithGitHub(); }}><Github size={18} aria-hidden="true" />{pending ? t.connecting : label}</button>;

  return <main className="github-entry github-front" lang={language === "ko" ? "ko" : undefined}>
    <header className="github-entry-header">
      <Link href="/" className="dashboard-brand" aria-label={t.home} title="DiffEvidence">
        <span className="dashboard-brand-mark" aria-hidden="true"><DiffEvidenceMark /></span>
      </Link>
      <nav className="front-header-actions" aria-label={t.account}>
        {previewDemoAvailable ? <Link className="github-entry-secondary-link github-entry-demo-link" href="/dashboard?demo=1">{t.previewDashboard}</Link> : null}
        {signIn("front-header-signin", t.signIn)}
      </nav>
    </header>

    <section className="front-hero" aria-labelledby="front-title">
      <div className="front-hero-copy">
        <h1 id="front-title">{t.title}</h1>
        <p className="front-lede">{t.lede}</p>
        <div className="front-cta">
          {signIn("dashboard-primary-action front-primary")}
          {message ? <p className="front-cta-status" role="status">{t[message]}</p> : null}
        </div>
      </div>
      <HomeSampleReport language={language} />
    </section>

    <section className="front-steps" aria-labelledby="front-steps-title">
      <h2 id="front-steps-title">{t.start}</h2>
      <ol>
        <li><span className="front-step-number" aria-hidden="true">1</span><p>{t.step1}</p></li>
        <li><span className="front-step-number" aria-hidden="true">2</span><div><p>{t.step2}</p></div></li>
        <li><span className="front-step-number" aria-hidden="true">3</span><p>{t.step3}</p></li>
      </ol>
    </section>

    <footer className="front-footer">
      <span className="dashboard-brand-mark" aria-hidden="true"><DiffEvidenceMark size={22} /></span>
      <span>DiffEvidence</span>
      <Link href={{ pathname: '/privacy' }}>{t.privacy}</Link>
      <Link href={{ pathname: '/terms' }}>{t.terms}</Link>
      {storeReviewDemoAvailable ? <Link href={{ pathname: '/review-demo' }}>{t.sample}</Link> : null}
      {signIn("front-footer-signin")}
    </footer>
  </main>;
}
