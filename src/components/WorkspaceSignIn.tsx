import { Github } from "lucide-react";
import { DiffEvidenceMark } from "./DiffEvidenceMark";
import { HomeSampleReport } from "./HomeSampleReport";

/** The signed-out workspace entry (first visit or an ended session): one GitHub sign-in beside the home page's fictional sample,
 *  and, in the app, a demo that opens the workspace on bundled sample data (onTryDemo),
 *  with the privacy policy, terms and account deletion as quiet footer links (all stay reachable before sign-in for the store listing).
 *  publicOrigin: the app's pre-login entry gives the web origin; its link handler opens that /terms inside the app
 *  (the same pattern as PrivacyPolicy). Without it the link stays relative. */
const COPY = {
  en: { title: "Sign in to DiffEvidence", lede: "Understand a pull request’s purpose and key changes.", connecting: "Connecting GitHub…", continue: "Continue with GitHub", demo: "Try the demo", about: "About DiffEvidence", sample: "View sample report", privacy: "Privacy policy", terms: "Terms of service", deletion: "Delete account" },
  ko: { title: "DiffEvidence에 로그인", lede: "PR의 목적과 핵심 변경을 한눈에 파악하세요.", connecting: "GitHub 연결 중…", continue: "GitHub로 계속하기", demo: "데모 둘러보기", about: "DiffEvidence 정보", sample: "샘플 보고서 보기", privacy: "개인정보처리방침", terms: "이용약관", deletion: "계정 삭제" }
} as const;

export function WorkspaceSignIn({ message, onSignIn, pending = false, onReviewDemo, onTryDemo, onPrivacy, publicOrigin = "", language = "en" }: { message: string; onSignIn: () => Promise<void>; pending?: boolean; onReviewDemo?: () => void; onTryDemo?: () => void; onPrivacy?: () => void; publicOrigin?: string; language?: "en" | "ko" }) {
  const t = COPY[language === "ko" ? "ko" : "en"];
  return <section className="github-entry github-front workspace-sign-in" aria-labelledby="github-sign-in-title" lang={language === "ko" ? "ko" : undefined}>
    <div className="workspace-sign-in-body">
      <div className="workspace-sign-in-panel">
        <span className="workspace-sign-in-mark"><DiffEvidenceMark size={30} /></span>
        <h1 id="github-sign-in-title">{t.title}</h1>
        <p className="workspace-sign-in-lede">{t.lede}</p>
        <button type="button" className="dashboard-primary-action front-primary" disabled={pending} aria-busy={pending} onClick={() => { void onSignIn(); }}><Github size={18} aria-hidden="true" /> {pending ? t.connecting : t.continue}</button>
        {onTryDemo ? <button type="button" className="dashboard-secondary-action workspace-sign-in-demo" disabled={pending} onClick={onTryDemo}>{t.demo}</button> : null}
        {message ? <p className="workspace-sign-in-status" role="status">{message}</p> : null}
      </div>
      <HomeSampleReport language={language === "ko" ? "ko" : "en"} />
    </div>
    <footer className="workspace-sign-in-footer">
      <nav aria-label={t.about}>
        {onReviewDemo ? <button type="button" onClick={onReviewDemo}>{t.sample}</button> : null}
        {onPrivacy ? <button type="button" onClick={onPrivacy}>{t.privacy}</button> : <a href="/privacy">{t.privacy}</a>}
        <a href={`${publicOrigin.replace(/\/+$/, "")}/terms`}>{t.terms}</a>
        <a href="/account/delete">{t.deletion}</a>
      </nav>
    </footer>
  </section>;
}
