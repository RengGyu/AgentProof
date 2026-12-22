import { AI_CONSENT_DECLINED_CODE, AI_CONSENT_DECLINED_MESSAGE } from "./ai-consent";

const SAFE_REPOSITORY_CONNECTION_FAILURE_CODES = new Map<string, string>([
  [AI_CONSENT_DECLINED_CODE, AI_CONSENT_DECLINED_MESSAGE],
  ["github_onboarding_activation_invalid", "Repository selection expired. Reconnect GitHub, then choose the repository again."],
  ["github_onboarding_repository_not_installed", "This repository is no longer available to the GitHub App. Update the App repository access, then reconnect."],
  ["github_onboarding_repository_fetch_failed", "DiffEvidence could not load repositories from GitHub. Reconnect GitHub and try again."],
  ["github_onboarding_grant_store_unavailable", "Repository connection storage is temporarily unavailable. Try again shortly."],
  ["github_onboarding_state_store_unavailable", "Repository selection storage is temporarily unavailable. Reconnect GitHub and try again."]
]);

const GITHUB_APP_SETUP_RESULT_MESSAGES = new Map<string, string>([
  ["pending", "GitHub finished installing the app, but it is not linked to this DiffEvidence account yet. Choose Add repositories to link it."],
  ["denied", "This GitHub account cannot access that app installation. Choose Add repositories to try again with an account that can."],
  ["expired", "GitHub App setup took too long or was already used. Choose Add repositories to start again."],
  ["invalid", "GitHub did not return the installation details. Choose Add repositories to start again."],
  ["unavailable", "GitHub App setup is temporarily unavailable. Please try again in a moment."]
]);

/** Plain text for the GitHub login result the login callback adds as ?login= when a browser page arrives there; unknown values show nothing. */
export function githubLoginResultMessage(result: unknown): string {
  return result === "failed" ? "GitHub login could not be completed. Try again." : "";
}

/** Plain text for the post-install result the GitHub App callback adds as ?githubApp=; unknown values show nothing. */
export function githubAppSetupResultMessage(result: unknown): string {
  return typeof result === "string" ? GITHUB_APP_SETUP_RESULT_MESSAGES.get(result) ?? "" : "";
}

export function githubOnboardingStartFailureMessage(code: unknown): string {
  if (code === "github_onboarding_not_configured" || code === "github_onboarding_state_store_unavailable") {
    return "GitHub installation is temporarily unavailable. Try again later.";
  }
  if (code === "github_onboarding_request_invalid") return "Start again from Add repositories.";
  return "GitHub App installation could not start.";
}

export function githubRepositoryConnectionFailureMessage(code: unknown): string {
  return typeof code === "string"
    ? SAFE_REPOSITORY_CONNECTION_FAILURE_CODES.get(code) ?? "Repository could not be connected."
    : "Repository could not be connected.";
}

export function dashboardRepositoryLoadFailureMessage(status: number | undefined, code: unknown): string {
  if (status === 401 || code === "dashboard_repositories_unauthorized") {
    return "Your sign-in session has expired. Continue with GitHub again to load connected repositories.";
  }
  if (status === 403) return "Workspace access is unavailable. Check repository access in Settings.";
  if (status === 503 || code === "dashboard_repositories_unavailable") {
    return "Connected repositories are temporarily unavailable. Try again shortly.";
  }
  return "Connected repositories could not be loaded. Try again.";
}

export function createRepositorySelectionGate() {
  let started = false;

  return {
    tryStart() {
      if (started) return false;
      started = true;
      return true;
    },
    reset() {
      started = false;
    }
  };
}
