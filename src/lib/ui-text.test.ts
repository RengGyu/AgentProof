import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { UI_TEXT_KEYS, uiServerText, uiText } from "./ui-text";
import { dashboardRepositoryLoadFailureMessage, githubAppSetupResultMessage, githubOnboardingStartFailureMessage, githubRepositoryConnectionFailureMessage } from "./github-onboarding-client";
import { resolveRepositorySelectionLoad } from "./repository-selection-state";
import { readAnalyzeResponse } from "./analyze-response";

const HANGUL = /[가-힣]/;
const korean = (text: string) => { const value = uiText(text, "ko"); expect(value, text).toMatch(HANGUL); return value; };

/** Server and shared helpers keep writing English; every screen that shows their text reads it in the app language. */
describe("uiText", () => {
  it("leaves English screens and unknown text unchanged", () => {
    expect(uiText("Repository could not be connected.", "en")).toBe("Repository could not be connected.");
    expect(uiText("Repository could not be connected.", undefined)).toBe("Repository could not be connected.");
    expect(uiText("Some new server sentence.", "ko")).toBe("Some new server sentence.");
    expect(uiText("", "ko")).toBe("");
  });

  it("translates every dashboard and onboarding message the client helpers can return", () => {
    const codes = ["github_onboarding_activation_invalid", "github_onboarding_repository_not_installed", "github_onboarding_repository_fetch_failed", "github_onboarding_grant_store_unavailable", "github_onboarding_state_store_unavailable", "github_onboarding_not_configured", "github_onboarding_request_invalid", "dashboard_repositories_unauthorized", "dashboard_repositories_unavailable", "other", undefined];
    const messages = new Set<string>();
    for (const code of codes) {
      messages.add(githubOnboardingStartFailureMessage(code));
      messages.add(githubRepositoryConnectionFailureMessage(code));
      for (const status of [undefined, 401, 403, 500, 503]) messages.add(dashboardRepositoryLoadFailureMessage(status, code));
    }
    for (const result of ["pending", "denied", "expired", "invalid", "unavailable"]) messages.add(githubAppSetupResultMessage(result));
    messages.add(resolveRepositorySelectionLoad({ status: 200, payload: { repositories: [{ id: 1, fullName: "o/r", private: false }] } }).message);
    messages.add(resolveRepositorySelectionLoad({ status: 200, payload: { repositories: [] } }).message);
    messages.add(resolveRepositorySelectionLoad({ status: 500, payload: null }).message);
    for (const message of messages) korean(message);
  });

  it("translates every fixed error and hint the analysis and code routes send", () => {
    const sources = ["src/lib/workspace-server/analyze.ts", "src/lib/github-analysis-access.ts", "src/lib/workspace-server/report-code.ts", "src/lib/analyze-response.ts", "src/lib/purpose-runtime.ts", "src/lib/purpose-failure.ts", "src/lib/paid-budget.ts"]
      .map(path => readFileSync(join(process.cwd(), path), "utf8")).join("\n");
    const literals = new Set<string>();
    for (const match of sources.matchAll(/(?:error|hint)\s*:\s*['"]([^'"]{12,})['"]/g)) literals.add(match[1]);
    for (const match of sources.matchAll(/failure\(\d{3},\s*"[^"]+",\s*"([^"]+)",\s*"([^"]+)"\)/g)) { literals.add(match[1]); literals.add(match[2]); }
    for (const match of sources.matchAll(/\? ?["']([A-Z][^"']{12,}[.])["']/g)) literals.add(match[1]);
    for (const match of sources.matchAll(/super\('([^']+)'/g)) literals.add(match[1]);
    for (const match of sources.matchAll(/return \[\s*"([^"]+)",\s*"([^"]+)"\s*\]/g)) { literals.add(match[1]); literals.add(match[2]); }
    expect(literals.size).toBeGreaterThan(60);
    for (const literal of literals) korean(literal);
  });

  it("keeps the dictionary to real sentences with Korean translations", () => {
    for (const key of UI_TEXT_KEYS) korean(key);
  });

  it("translates GitHub fetch failures with their variable reason and status", () => {
    expect(uiText("GitHub PR fetch failed: the selected GitHub access was rejected. (HTTP 401).", "ko"))
      .toBe("GitHub에서 PR을 가져오지 못했습니다: 선택한 GitHub 권한이 거부되었습니다. (HTTP 401)");
    expect(uiText("GitHub PR fetch failed: GitHub API rate limit was reached until 12:00 UTC. (HTTP 403).", "ko")).toContain("요청 한도");
    expect(uiText("GitHub PR fetch failed: GitHub metadata request timed out or network failed.", "ko")).toContain("네트워크 오류");
  });

  it("never leaves unexplained English on a Korean screen for server text", () => {
    expect(uiServerText("Unexpected upstream message", "ko", "분석 요청을 완료하지 못했습니다.")).toBe("분석 요청을 완료하지 못했습니다.");
    expect(uiServerText("분석 한도를 모두 사용했습니다.", "ko", "대체 문구")).toBe("분석 한도를 모두 사용했습니다.");
    expect(uiServerText("Too many requests. Please wait before retrying.", "ko", "대체 문구")).toBe("요청이 너무 많습니다. 잠시 기다린 뒤 다시 시도하세요.");
    expect(uiServerText("Unexpected upstream message", "en", "대체 문구")).toBe("Unexpected upstream message");
  });

  it("covers the analysis response fallbacks shown when the server sends no JSON", async () => {
    for (const status of [200, 400, 429, 503]) {
      const parsed = await readAnalyzeResponse(new Response("<html>", { status }));
      korean(parsed.error!);
      korean(parsed.hint!);
    }
  });
});
