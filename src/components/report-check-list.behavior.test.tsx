import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ReportTopSummary } from "./ReportTopSummary";
import { getStoreReviewSample } from "@/lib/store-review-demo";

// The lightweight hook host of the dashboard behavior tests: real handlers, no DOM.
const hooks = vi.hoisted(() => ({ slots: [] as any[], index: 0 }));
vi.mock("react", async original => ({
  ...await original<typeof import("react")>(),
  useState(initial: any) {
    const index = hooks.index++;
    if (!(index in hooks.slots)) hooks.slots[index] = typeof initial === "function" ? initial() : initial;
    return [hooks.slots[index], (next: any) => { hooks.slots[index] = typeof next === "function" ? next(hooks.slots[index]) : next; }];
  },
  useRef(initial: any) { const index = hooks.index++; return hooks.slots[index] ??= { current: initial }; },
  useEffect() { hooks.index++; }
}));
function nodes(value: any): any[] { return Array.isArray(value) ? value.flatMap(nodes) : value?.props ? [value, ...nodes(value.props.children ?? null)] : []; }
beforeEach(() => { hooks.slots = []; hooks.index = 0; });
afterEach(() => vi.unstubAllGlobals());

type Report = NonNullable<ReturnType<typeof getStoreReviewSample>>["report"];
type Clause = NonNullable<NonNullable<Report>["purposeReview"]>["clauses"][number];
const sample = (locale: "en" | "ko", edit?: (clauses: Clause[]) => Clause[]) => {
  const report = getStoreReviewSample(undefined, locale)!.report!;
  if (edit) report.purposeReview!.clauses = edit(report.purposeReview!.clauses);
  return report;
};
const plain = (html: string) => html.replace(/<[^>]+>/g, "");
/** One rendered summary whose count toggles can be tapped; each tap re-renders with the real handlers. */
function summary(report: Report) {
  const render = () => { hooks.index = 0; return nodes(ReportTopSummary({ report })); };
  let tree = render();
  const counts = () => tree.filter(n => n.type === "button" && n.props.className === "report-count-toggle");
  const groupOf = (button: any) => button.props.id.match(/^purpose-count-(\w+)-/)[1];
  const list = () => tree.find(n => n.props?.className === "report-check-list");
  return {
    get tree() { return tree; },
    rerender() { tree = render(); },
    tap(group: string) { counts().find(b => groupOf(b) === group)!.props.onClick(); tree = render(); },
    /** Groups whose toggle is expanded. */
    expanded: () => counts().filter(b => b.props["aria-expanded"]).map(groupOf),
    counts, groupOf, list,
    /** Lines of the open list: [state class, row number, purpose, visible item text, aria-controls]. */
    lines: () => [...renderToStaticMarkup(list()).matchAll(/<button type="button" class="report-check-item state-([\w-]+)" aria-controls="([^"]+)"><span class="report-check-number">(\d+)<\/span><span class="report-check-purpose">([^<]*)<\/span>(?:<span class="report-check-text">([\s\S]*?)<\/span>)?<\/button>/g)]
      .map(m => [m[1], m[3], m[4], plain(m[5] ?? ""), m[2]])
  };
}
const rowId = (report: Report, n: number) => "purpose-row-" + report!.purposeReview!.clauses[n - 1].clauseId;
const openCondition = (text: string, kind: "condition" | "exception" | "additional_request" = "condition") => ({ text, kind, state: "open" as const });

describe("report top summary: a count opens the rows of its own category", () => {
  it.each([
    ["ko", {
      conflict: [["conflict", "4", "한도에 걸리면 언제 다시 쓸 수 있는지 알려 준다.", "불일치 이유: 요청은 초기화 시각 안내인데, 인용한 응답에는 오류 코드만 있다."]],
      check: [["check", "3", "같은 커밋은 10분 안에 다시 분석하지 않는다.", "남은 확인: options.repeatWindowMs의 기본값이 어디서 정해지고 10분인지"]],
      open: [["fit-open", "2", "웹과 모바일 요청 모두에 한 달 50번이라는 하나의 한도를 적용한다.", "남은 확인: 다시 시도한 분석은 두 번 계산되지 않는다."]],
      fit: [["fit", "1", "계정마다 하루 분석은 최대 10번까지만 허용한다.", ""]]
    }],
    ["en", {
      conflict: [["conflict", "4", "Tell the user when the limit resets.", "Why it conflicts: The request asks for the reset time, but the cited response has only the error code."]],
      check: [["check", "3", "Do not analyze the same commit again within 10 minutes.", "Left to confirm: Where options.repeatWindowMs gets its default, and whether that default is 10 minutes"]],
      open: [["fit-open", "2", "Apply one monthly limit of 50 analyses to both web and mobile requests.", "Left to confirm: A retried analysis is not counted twice."]],
      fit: [["fit", "1", "Allow at most 10 analyses per account per day.", ""]]
    }]
  ] as const)("store sample (%s): closed at first; each count lists only its own rows, a fit row by number and purpose only", (locale, byGroup) => {
    const report = sample(locale), before = JSON.stringify(report), view = summary(report);
    expect(view.counts().map(view.groupOf)).toEqual(["conflict", "check", "open", "fit"]);
    expect(view.expanded()).toEqual([]);
    expect(view.list().props.hidden).toBe(true);
    expect(view.lines()).toEqual([]);
    for (const [group, items] of Object.entries(byGroup)) {
      view.tap(group);
      expect(view.expanded()).toEqual([group]);
      const list = view.list(), button = view.counts().find(b => view.groupOf(b) === group)!;
      expect(list.props.hidden).toBe(false);
      expect(button.props["aria-controls"]).toBe(list.props.id);
      expect(list.props["aria-labelledby"]).toBe(button.props.id);
      expect(view.lines()).toEqual((items as readonly (readonly string[])[]).map(([state, n, purpose, text]) => [state, n, purpose, text, rowId(report, Number(n))]));
      view.tap(group);
    }
    expect(JSON.stringify(report)).toBe(before);
  });

  it("tapping the open count again closes its list; tapping another count switches to that count's rows", () => {
    const view = summary(sample("ko"));
    view.tap("conflict");
    expect(view.expanded()).toEqual(["conflict"]);
    view.tap("check");
    expect(view.expanded()).toEqual(["check"]);
    expect(view.lines().map(l => l[1])).toEqual(["3"]);
    view.tap("check");
    expect(view.expanded()).toEqual([]);
    expect(view.list().props.hidden).toBe(true);
    expect(view.list().props["aria-labelledby"]).toBeUndefined();
    expect(view.lines()).toEqual([]);
  });

  it.each([["ko", "남은 확인"], ["en", "Left to confirm"]] as const)("a row with only an open additional request lists that request (%s)", (locale, label) => {
    const request = locale === "ko" ? "한도 초과 응답에 남은 횟수를 함께 보낸다." : "Send the remaining count with the limit response.";
    const view = summary(sample(locale, ([fit, core, check, conflict]) => {
      core.claimFit!.conditions = [core.claimFit!.conditions[0], openCondition(request, "additional_request")];
      return [fit, core, check, conflict];
    }));
    view.tap("open");
    expect(view.lines().map(l => [l[0], l[1], l[3]])).toEqual([["fit-open", "2", `${label}: ${request}`]]);
  });

  it.each([["ko", "남은 확인", "외 2건"], ["en", "Left to confirm", "and 2 more"]] as const)("several open items show the first and how many more (%s)", (locale, label, more) => {
    const view = summary(sample(locale, ([fit, core, check, conflict]) => {
      core.claimFit!.conditions = [...core.claimFit!.conditions, openCondition("Second open condition."), openCondition("An extra request.", "additional_request")];
      return [fit, core, check, conflict];
    }));
    view.tap("open");
    const first = locale === "ko" ? "다시 시도한 분석은 두 번 계산되지 않는다." : "A retried analysis is not counted twice.";
    expect(view.lines().map(l => l[3])).toEqual([`${label}: ${first} ${more}`]);
  });

  it("a core row and rows with contradicted additional requests list their own row note, in row order", () => {
    const view = summary(sample("en", ([fit, core, check, conflict]) => {
      const blocked = { ...structuredClone(core), clauseId: "pc_blocked", counterEvidenceRefs: [core.changeDescriptions[0].evidenceRefs[0]] } as Clause;
      const requested = structuredClone(check);
      delete requested.checkFocus;
      requested.sourceAssessment!.additionalRequirements = [{ text: "Return Retry-After.", implementation: "contradicts", evidenceRefs: [] }, { text: "Log the refusal.", implementation: "contradicts", evidenceRefs: [] }];
      return [fit, blocked, requested, conflict];
    }));
    expect(view.counts().map(view.groupOf)).toEqual(["conflict", "core", "fit"]);
    view.tap("conflict");
    expect(view.lines().map(l => [l[0], l[1], l[3]])).toEqual([
      ["conflict", "3", "Additional request the code conflicts with: Return Retry-After. and 1 more"],
      ["conflict", "4", "Why it conflicts: The request asks for the reset time, but the cited response has only the error code."]
    ]);
    view.tap("core");
    expect(view.lines().map(l => [l[0], l[1], l[3]])).toEqual([["core", "2", "Left to confirm: A retried analysis is not counted twice."]]);
  });

  it("a conflict row without a stored reason shows its change as the table does", () => {
    const view = summary(sample("ko", ([fit, core, check, conflict]) => { delete conflict.unconfirmed; return [fit, core, check, conflict]; }));
    view.tap("conflict");
    expect(view.lines().map(l => l[3])).toEqual(["한도 응답에 초기화 시각 없음"]);
  });

  it("a list line opens its row, scrolls it into view and moves focus to the row's toggle", () => {
    const report = sample("ko"), target = report.purposeReview!.clauses[1].clauseId, view = summary(report);
    const toggle = () => view.tree.find(n => n.props?.className?.startsWith?.("report-row-toggle") && n.props["aria-controls"] === "purpose-row-" + target)!;
    expect(toggle().props["aria-expanded"]).toBe(false);
    view.tap("open");
    const focus = vi.fn(), scrollIntoView = vi.fn(), other = { dataset: { purposeClause: "pc_other" }, scrollIntoView: vi.fn() };
    const row = { dataset: { purposeClause: target }, scrollIntoView, querySelector: () => ({ focus }) };
    view.tree.find(n => n.type === "table")!.props.ref.current = { querySelectorAll: () => [other, row] };
    vi.stubGlobal("requestAnimationFrame", (run: () => void) => run());
    vi.stubGlobal("matchMedia", () => ({ matches: true }));
    const line = () => view.tree.find(n => n.type === "button" && n.props.className?.startsWith("report-check-item") && n.props["aria-controls"] === "purpose-row-" + target)!;
    line().props.onClick();
    view.rerender();
    expect(toggle().props["aria-expanded"]).toBe(true);
    expect(view.tree.find(n => n.type === "tr" && n.props.id === "purpose-row-" + target)!.props.hidden).toBe(false);
    expect(scrollIntoView).toHaveBeenCalledWith({ block: "start", behavior: "auto" });
    expect(other.scrollIntoView).not.toHaveBeenCalled();
    expect(focus).toHaveBeenCalledWith({ preventScroll: true });
    // A second tap keeps the row open (a line never closes a row), and the opened count stays open.
    line().props.onClick();
    view.rerender();
    expect(toggle().props["aria-expanded"]).toBe(true);
    expect(view.expanded()).toEqual(["open"]);
  });
});
