"use client";

import Link from "next/link";
import { Github } from "lucide-react";
import { BetaNote } from "./BetaNote";
import { DiffEvidenceMark } from "./DiffEvidenceMark";
import { useEffect, useState } from "react";
import { HomeSampleReport } from "./HomeSampleReport";

/** The public front door: product value and sign-in, one fictional sample report, and how to start. */
export function PublicGitHubEntry({ previewDemoAvailable = false, storeReviewDemoAvailable = false }: { previewDemoAvailable?: boolean; storeReviewDemoAvailable?: boolean }) {
  const [message, setMessage] = useState<string | null>(null);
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
      setMessage("GitHub sign-in is temporarily unavailable. Please try again.");
    } catch {
      setMessage("GitHub sign-in is temporarily unavailable. Please try again.");
    } finally {
      setPending(false);
    }
  }

  const signIn = (className: string, label = "Continue with GitHub") => <button type="button" className={className} disabled={pending} aria-busy={pending} onClick={() => { void continueWithGitHub(); }}><Github size={18} aria-hidden="true" />{pending ? "Connecting GitHub…" : label}</button>;

  return <main className="github-entry github-front">
    <header className="github-entry-header">
      <Link href="/" className="dashboard-brand" aria-label="DiffEvidence home" title="DiffEvidence">
        <span className="dashboard-brand-mark" aria-hidden="true"><DiffEvidenceMark /></span>
      </Link>
      <nav className="front-header-actions" aria-label="Account">
        {previewDemoAvailable ? <Link className="github-entry-secondary-link github-entry-demo-link" href="/dashboard?demo=1">Preview dashboard</Link> : null}
        {signIn("front-header-signin", "Sign in")}
      </nav>
    </header>

    <section className="front-hero" aria-labelledby="front-title">
      <div className="front-hero-copy">
        <BetaNote />
        <h1 id="front-title">Understand a pull request’s purpose and key changes.</h1>
        <p className="front-lede">Read a concise report with code references, related tests and GitHub CI results.</p>
        <div className="front-cta">
          {signIn("dashboard-primary-action front-primary")}
          {message ? <p className="front-cta-status" role="status">{message}</p> : null}
        </div>
      </div>
      <HomeSampleReport />
    </section>

    <section className="front-steps" aria-labelledby="front-steps-title">
      <h2 id="front-steps-title">Get started</h2>
      <ol>
        <li><span className="front-step-number" aria-hidden="true">1</span><p>Sign in with GitHub.</p></li>
        <li><span className="front-step-number" aria-hidden="true">2</span><div><p>Connect repositories.</p></div></li>
        <li><span className="front-step-number" aria-hidden="true">3</span><p>Choose a PR and generate its report.</p></li>
      </ol>
    </section>

    <footer className="front-footer">
      <span className="dashboard-brand-mark" aria-hidden="true"><DiffEvidenceMark size={22} /></span>
      <span>DiffEvidence</span>
      <Link href={{ pathname: '/privacy' }}>Privacy policy</Link>
      <Link href={{ pathname: '/terms' }}>Terms of service</Link>
      {storeReviewDemoAvailable ? <Link href={{ pathname: '/review-demo' }}>View sample report</Link> : null}
      {signIn("front-footer-signin")}
    </footer>
  </main>;
}
