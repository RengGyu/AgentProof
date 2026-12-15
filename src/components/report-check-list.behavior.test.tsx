import { afterEach, beforeEach, expect, it, vi } from "vitest";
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

it("a check line opens its row, scrolls it into view and moves focus to the row's toggle", () => {
  const report = getStoreReviewSample(undefined, "ko")!.report!, target = report.purposeReview!.clauses[1].clauseId;
  const render = () => { hooks.index = 0; return nodes(ReportTopSummary({ report })); };
  const toggle = (tree: any[]) => tree.find(n => n.props?.className?.startsWith?.("report-row-toggle") && n.props["aria-controls"] === "purpose-row-" + target)!;
  let tree = render();
  expect(toggle(tree).props["aria-expanded"]).toBe(false);
  const focus = vi.fn(), scrollIntoView = vi.fn(), other = { dataset: { purposeClause: "pc_other" }, scrollIntoView: vi.fn() };
  const row = { dataset: { purposeClause: target }, scrollIntoView, querySelector: () => ({ focus }) };
  tree.find(n => n.type === "table")!.props.ref.current = { querySelectorAll: () => [other, row] };
  vi.stubGlobal("requestAnimationFrame", (run: () => void) => run());
  vi.stubGlobal("matchMedia", () => ({ matches: true }));
  const line = tree.find(n => n.type === "button" && n.props.className?.startsWith("report-check-item") && n.props["aria-controls"] === "purpose-row-" + target)!;
  line.props.onClick();
  tree = render();
  expect(toggle(tree).props["aria-expanded"]).toBe(true);
  expect(tree.find(n => n.type === "tr" && n.props.id === "purpose-row-" + target)!.props.hidden).toBe(false);
  expect(scrollIntoView).toHaveBeenCalledWith({ block: "start", behavior: "auto" });
  expect(other.scrollIntoView).not.toHaveBeenCalled();
  expect(focus).toHaveBeenCalledWith({ preventScroll: true });
  // A second tap keeps the row open (the line never closes a row).
  tree.find(n => n.type === "button" && n.props["aria-controls"] === "purpose-row-" + target && n.props.className?.startsWith("report-check-item"))!.props.onClick();
  expect(toggle(render()).props["aria-expanded"]).toBe(true);
});
