import { readFileSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { settingsCopy } from "./settings-copy";
import { reportCopy } from "./report-copy";
import { ConnectRepositoryGuide } from "./PublicGitHubDashboard";
import { HomeSampleReport } from "./HomeSampleReport";
import { PrivacyPolicy } from "./PrivacyPolicy";
import { TermsOfService } from "./TermsOfService";
import { activityStateLabel } from "@/lib/dashboard-activity";
import { dashboardAnalysisFailureMessage } from "@/lib/github-dashboard-view-model";

/** UI text follows the one app language; stored values (activity states, server summaries) stay English. */
describe("app-language UI copy", () => {
  it("settings copy has a Korean entry for every English entry", () => {
    const en = settingsCopy("en"), ko = settingsCopy("ko");
    expect(Object.keys(ko).sort()).toEqual(Object.keys(en).sort());
    for (const [key, value] of Object.entries(ko)) {
      if (typeof value === "function") continue;
      // Every Korean string is actually Korean, not a copy of the English one.
      expect(value, key).toMatch(/[가-힣]/);
    }
  });

  it("the paid-action copy names the paid analysis allowance in both languages", () => {
    expect(settingsCopy("en").connectPublicBody).toContain("paid analysis allowance");
    expect(settingsCopy("ko").connectPublicBody).toContain("유료 분석 한도");
    expect(settingsCopy("en").automaticAnalysisDetail).toContain("paid analysis allowance");
    expect(settingsCopy("ko").automaticAnalysisDetail).toContain("유료 분석 한도");
    expect(settingsCopy("ko").connectPublicTitle).toBe("이 저장소를 연결할까요?");
  });

  it("inbox states read in Korean while the stored state stays English", () => {
    expect(activityStateLabel("Analysis ready", "ko")).toBe("분석 완료");
    expect(activityStateLabel("Needs attention", "ko")).toBe("확인 필요");
    expect(activityStateLabel("Report stale", "ko")).toBe("이전 결과");
    expect(activityStateLabel("Analysis ready", "en")).toBe("Analysis ready");
    expect(activityStateLabel("Analysis pending")).toBe("Analysis pending");
  });

  it("analysis failure messages follow the language, from a code or from the English summary a server sent", () => {
    expect(dashboardAnalysisFailureMessage({ code: "soft_stop" })).toBe("The paid analysis limit has been reached. Wait before starting another analysis.");
    expect(dashboardAnalysisFailureMessage({ code: "soft_stop" }, "ko")).toBe("유료 분석 한도에 도달했습니다. 다음 분석은 조금 기다린 뒤 시작하세요.");
    const summary = dashboardAnalysisFailureMessage({ code: "github_fetch_failed" });
    expect(dashboardAnalysisFailureMessage({ summary }, "ko")).toBe("GitHub에 연결하지 못했습니다. 잠시 후 다시 시도하세요.");
    expect(dashboardAnalysisFailureMessage({ summary: "provider said: secret" }, "ko")).toBe("분석이 끝나지 않았습니다. 이미 저장된 보고서는 그대로 볼 수 있습니다.");
    expect(dashboardAnalysisFailureMessage(undefined)).toBe("Analysis did not finish. Existing saved reports remain available.");
  });

  it("the first-connection guide reads in Korean", () => {
    const html = renderToStaticMarkup(<ConnectRepositoryGuide stage="install" copy={settingsCopy("ko")} onInstall={() => {}} onConfirm={() => {}} />);
    for (const text of ["저장소 연결", "GitHub로 로그인함", "앱을 설치하고 저장소 선택", "저장소 추가", "PR 보고서 열기"]) expect(html).toContain(text);
    expect(html).not.toMatch(/Connect a repository|Signed in with GitHub|Add repositories/);
    expect(renderToStaticMarkup(<ConnectRepositoryGuide stage="install" onInstall={() => {}} onConfirm={() => {}} />)).toContain("Connect a repository");
  });

  it("the home sample report labels follow the language; code and paths stay as they are", () => {
    const ko = renderToStaticMarkup(<HomeSampleReport language="ko" />);
    for (const text of ["예시 보고서 · 가상 저장소", "변경", "테스트 기대", "AI 해석", "통과", "40–58번 줄"]) expect(ko).toContain(text);
    expect(ko).toContain("upload.ts:40–58");
    expect(ko).not.toContain("Sample report");
    expect(renderToStaticMarkup(<HomeSampleReport />)).toContain("Sample report · Fictional repository");
  });

  it("the code viewer header and notes have Korean copy", () => {
    const t = reportCopy("ko");
    expect(t.codeRevision("abc")).toBe("리비전 abc");
    expect(t.codeLines(3, 9)).toBe("3–9번 줄");
    expect(t.codeTotalLines(120)).toBe("파일 전체 120줄");
    expect(t.codeExcerptNote).toBe("일부만 표시, 비밀값 가림");
    expect(reportCopy("en").codeExcerptNote).toBe("excerpt only, secrets redacted");
  });

  it("the Korean privacy policy and terms name the Korean account-deletion control", () => {
    for (const html of [renderToStaticMarkup(<PrivacyPolicy language="ko" />), renderToStaticMarkup(<TermsOfService language="ko" />)]) {
      expect(html).toContain("계정 메뉴의 계정 삭제");
      expect(html).not.toContain("Delete account");
    }
    expect(renderToStaticMarkup(<PrivacyPolicy language="en" />)).toContain("Use Delete account in the account menu");
  });
});

describe("design tokens on the remaining screens", () => {
  const css = (path: string) => readFileSync(join(__dirname, path), "utf8");
  it("account deletion's destructive action is the one red control", () => {
    expect(css("AccountDeletionPanel.css")).toMatch(/\.account-deletion-panel button\.is-danger \{[^}]*background: var\(--c-fail\)/);
    expect(readFileSync(join(__dirname, "AccountDeletionPanel.tsx"), "utf8")).toContain('<button type="submit" className="is-danger"');
  });
  it("error banners and dialogs use the shared tokens", () => {
    const workspace = css("../app/reading-workspace.css");
    expect(workspace).toMatch(/:is\(\.dashboard-message, \.dashboard-inbox > p\)\[role="alert"\] \{[^}]*var\(--c-fail-bg\)/);
    expect(workspace).toMatch(/\.analysis-choice-actions > \.is-danger \{[^}]*var\(--c-fail\)/);
    expect(css("../app/globals.css")).not.toMatch(/rgba\(14, 90, 83|backdrop-filter|#ecfdf5/);
  });
});
