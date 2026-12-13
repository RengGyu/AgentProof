import { beforeEach, expect, it, vi } from "vitest";
import { ReportRowFeedback } from "./ReportRowFeedback";
import { ReportTopSummary } from "./ReportTopSummary";
import { reportFeedbackReview } from "@/lib/test-support/report-feedback-fixture";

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
  useId() { hooks.index++; return "feedback-test"; },
  useEffect() { hooks.index++; }
}));
const review = reportFeedbackReview(), clause = review.clauses[0];
function nodes(value: any): any[] { return Array.isArray(value) ? value.flatMap(nodes) : value?.props ? [value, ...nodes(value.props.children ?? null)] : []; }
beforeEach(() => { hooks.slots = []; hooks.index = 0; });

it("keeps focus on the row's problem control after sending, and only after a saved send", async () => {
  for (const [status, focused] of [[200, 1], [503, 0]] as const) {
    hooks.slots = [];
    const request = vi.fn(async () => new Response("{}", { status }));
    const render = () => { hooks.index = 0; return ReportRowFeedback({ reportId: "r1", clause, locale: "en", runtime: { request } }); };
    const control = { focus: vi.fn() };
    let tree = render();
    nodes(tree).find(n => n.type === "summary")!.props.ref.current = control;
    nodes(tree).find(n => n.type === "input")!.props.onChange();
    tree = render();
    const form = nodes(tree).find(n => n.type === "form")!;
    const sending = form.props.onSubmit({ preventDefault() {} });
    // A second press while the first is pending sends nothing more.
    const again = nodes(render()).find(n => n.type === "form")!.props.onSubmit({ preventDefault() {} });
    await sending; await again;
    expect(request).toHaveBeenCalledTimes(1);
    expect(control.focus).toHaveBeenCalledTimes(focused);
    expect(Boolean(nodes(render()).find(n => n.type === "form"))).toBe(status !== 200);
  }
});

it("keys each row's problem form by saved report, so its state never carries to another report with the same row id", () => {
  const report = { requirements: [], testing: {}, purposeReview: review } as never;
  const form = (reportId: string) => { hooks.slots = []; hooks.index = 0;
    return nodes(ReportTopSummary({ report, feedback: { reportId, runtime: { request: vi.fn() } } })).find(n => n.type === ReportRowFeedback)!; };
  expect(form("report-v1").key).toBe("report-v1");
  expect(form("report-v2").key).toBe("report-v2");
});
