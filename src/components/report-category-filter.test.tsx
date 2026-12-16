import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ReportTopSummary } from "./ReportTopSummary";
import { getStoreReviewSample } from "@/lib/store-review-demo";

// Lightweight hook host: real handlers, no DOM; each tap re-renders.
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

const sample = (locale: "en" | "ko") => getStoreReviewSample(undefined, locale)!.report!;
function host(locale: "en" | "ko") {
  const report = sample(locale);
  const tree = () => { hooks.index = 0; return ReportTopSummary({ report, stored: true }) as any; };
  const html = () => renderToStaticMarkup(tree());
  const chips = () => nodes(tree()).filter(n => n.type === "button" && n.props.className === "report-count-toggle");
  const tap = (index: number) => chips()[index].props.onClick();
  const rowIds = () => [...html().matchAll(/<tr class="report-purpose-row[^"]*" data-purpose-clause="([^"]+)"/g)].map(m => m[1]);
  const labels = () => [...(html().match(/<p class="report-verdict-counts"[\s\S]*?<\/p>/)?.[0] ?? "").matchAll(/<button[^>]*aria-pressed="(\w+)"[^>]*>[\s\S]*?([^<>]+) <b>(\d+)<\/b>/g)].map(m => `${m[2]}:${m[3]}:${m[1]}`);
  return { report, html, tap, rowIds, labels };
}

describe("report category filter", () => {
  it.each([
    ["ko", ["전체:4:true", "불일치:1:false", "확인 필요:1:false", "조건 미확인:1:false", "코드 일치:1:false"]],
    ["en", ["All:4:true", "Conflicts:1:false", "Needs confirmation:1:false", "Conditions open:1:false", "Source aligned:1:false"]]
  ] as const)("starts on All with every row, then one chip per category, most urgent first (%s)", (locale, expected) => {
    const h = host(locale);
    expect(h.labels()).toEqual(expected);
    expect(h.rowIds()).toHaveLength(4);
    expect(h.html()).not.toContain("report-check-list");
  });

  it("a category shows only its own rows; All shows every row again", () => {
    const h = host("ko"), all = h.rowIds();
    h.tap(1); expect(h.labels()[1]).toBe("불일치:1:true"); expect(h.rowIds()).toHaveLength(1);
    h.tap(4); expect(h.labels()[4]).toBe("코드 일치:1:true"); expect(h.rowIds()).toHaveLength(1);
    h.tap(3); expect(h.rowIds()).toHaveLength(1); expect(h.rowIds()).not.toEqual([]);
    h.tap(0); expect(h.labels()[0]).toBe("전체:4:true"); expect(h.rowIds()).toEqual(all);
  });

  it("a single-row report shows no chips", () => {
    const report = sample("en");
    report.purposeReview!.clauses = report.purposeReview!.clauses.slice(0, 1);
    hooks.index = 0;
    expect(renderToStaticMarkup(ReportTopSummary({ report, stored: true }) as any)).not.toContain("report-verdict-counts");
  });
});
