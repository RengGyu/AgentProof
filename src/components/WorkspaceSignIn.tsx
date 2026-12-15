import { Github } from "lucide-react";
import { BetaNote } from "./BetaNote";
import { DiffEvidenceMark } from "./DiffEvidenceMark";
import { HomeSampleReport } from "./HomeSampleReport";

/** The signed-out workspace entry (first visit or an ended session): one GitHub sign-in beside the home page's fictional sample,
 *  with the privacy policy, terms and account deletion as quiet footer links (all stay reachable before sign-in for the store listing).
 *  publicOrigin: a native screen whose link handler does not open /terms gives the web origin, so the terms open from there
 *  (the same pattern as PrivacyPolicy); without it the link stays relative. */
export function WorkspaceSignIn({ message, onSignIn, pending = false, onReviewDemo, onPrivacy, publicOrigin = "" }: { message: string; onSignIn: () => Promise<void>; pending?: boolean; onReviewDemo?: () => void; onPrivacy?: () => void; publicOrigin?: string }) {
  return <section className="github-entry github-front workspace-sign-in" aria-labelledby="github-sign-in-title">
    <div className="workspace-sign-in-body">
      <div className="workspace-sign-in-panel">
        <span className="workspace-sign-in-mark"><DiffEvidenceMark size={30} /></span>
        <BetaNote />
        <h1 id="github-sign-in-title">Sign in to DiffEvidence</h1>
        <p className="workspace-sign-in-lede">Understand a pull request’s purpose and key changes.</p>
        <button type="button" className="dashboard-primary-action front-primary" disabled={pending} aria-busy={pending} onClick={() => { void onSignIn(); }}><Github size={18} aria-hidden="true" /> {pending ? "Connecting GitHub…" : "Continue with GitHub"}</button>
        {message ? <p className="workspace-sign-in-status" role="status">{message}</p> : null}
      </div>
      <HomeSampleReport />
    </div>
    <footer className="workspace-sign-in-footer">
      <nav aria-label="About DiffEvidence">
        {onReviewDemo ? <button type="button" onClick={onReviewDemo}>View sample report</button> : null}
        {onPrivacy ? <button type="button" onClick={onPrivacy}>Privacy policy</button> : <a href="/privacy">Privacy policy</a>}
        <a href={`${publicOrigin.replace(/\/+$/, "")}/terms`}>Terms of service</a>
        <a href="/account/delete">Delete account</a>
      </nav>
    </footer>
  </section>;
}
