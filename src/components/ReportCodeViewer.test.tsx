import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ReportCodeViewer, clearReportCodeCache } from "./ReportCodeViewer";
import type { PrEvidenceReviewItem } from "@/lib/pr-evidence-review";
const hooks = vi.hoisted(() => ({ slots: [] as any[], index: 0, effects: [] as Array<() => void> }));
vi.mock("react", async original => ({
  ...await original<typeof import("react")>(),
  useState(initial: any) { const index = hooks.index++; if (!(index in hooks.slots)) hooks.slots[index] = typeof initial === "function" ? initial() : initial; return [hooks.slots[index], (next: any) => { hooks.slots[index] = typeof next === "function" ? next(hooks.slots[index]) : next; }]; },
  useEffect(work: () => any, deps: any[]) { const index = hooks.index++; const old = hooks.slots[index]; if (!old || deps.some((v,i) => v !== old.deps[i])) hooks.effects.push(() => { old?.cleanup?.(); hooks.slots[index] = { deps, cleanup: work() }; }); }
}));
const head = "a".repeat(40);
let item: PrEvidenceReviewItem, id: string, tree: any, runtime: any, response: any;
let request: ReturnType<typeof vi.fn<(path: string, init?: RequestInit) => Promise<Response>>>;
function nodes(value: any = tree): any[] { return Array.isArray(value) ? value.flatMap(n => nodes(n)) : value?.props ? [value, ...nodes(value.props.children ?? null)] : []; }
function text(value: any = tree): string { return Array.isArray(value) ? value.map(v => text(v)).join(" ") : value?.props ? text(value.props.children ?? null) : typeof value === "string" || typeof value === "number" ? String(value) : ""; }
function render() { hooks.index = 0; tree = ReportCodeViewer({ item, reportId: id, runtime }); hooks.effects.splice(0).forEach(work => work()); }
async function settle() { for (let i = 0; i < 16; i++) await Promise.resolve(); render(); }
function click(label: string) { const button = nodes().find(node => node.type === "button" && node.props["aria-label"] === label); expect(button, label).toBeTruthy(); button.props.onClick(); render(); }
beforeEach(() => {
  hooks.slots = []; hooks.index = 0; hooks.effects = []; id = "report-one"; clearReportCodeCache();
  item = { evidenceId: "code", kind: "code", label: "src/reset.ts", line: 25, relation: "candidate", url: `https://github.com/owner/repo/blob/${head}/src/reset.ts#L25` };
  response = { reference: "code:25", path: "src/reset.ts", revision: head, focusLine: 25, totalLines: 30, lines: [{ number: 25, text: "return expired;" }], truncated: true };
  request = vi.fn(async () => Response.json(response)); runtime = { request };
});
afterEach(() => { hooks.slots.forEach(slot => slot?.cleanup?.()); });
it("loads no code until requested, then shows exact file/revision/line text inside the app", async () => {
  render(); expect(request).not.toHaveBeenCalled();
  click("Read code for src/reset.ts"); expect(text()).toContain("Loading referenced code"); await settle();
  expect(request.mock.calls[0][0]).toBe("/api/dashboard/report-code?reportId=report-one&reference=code%3A25");
  expect(text()).toContain("src/reset.ts"); expect(text()).toContain(head.slice(0, 12));
  expect(text()).toContain("25"); expect(text()).toContain("return expired;");
  expect(text()).toContain("secrets redacted"); expect(text()).not.toMatch(/before|after|removed line/i);
  expect(nodes().some(node => node.props.className === "report-code-scroll" && node.props.tabIndex === 0)).toBe(true);
  click("Close code for src/reset.ts"); expect(text()).not.toContain("return expired;");
});
it("reopens code already read on this page without another request", async () => {
  render(); click("Read code for src/reset.ts"); await settle();
  click("Close code for src/reset.ts"); click("Read code for src/reset.ts"); await settle();
  expect(request).toHaveBeenCalledTimes(1); expect(text()).toContain("return expired;");
  clearReportCodeCache(); click("Close code for src/reset.ts"); click("Read code for src/reset.ts"); await settle();
  expect(request).toHaveBeenCalledTimes(2);
});
it("aborts an on-demand read on close and ignores its late response", async () => {
  let finish!: (value: Response) => void; request.mockImplementation(() => new Promise(resolve => { finish = resolve; }));
  render(); click("Read code for src/reset.ts"); const signal = request.mock.calls[0][1]?.signal;
  click("Close code for src/reset.ts"); expect(signal?.aborted).toBe(true);
  finish(Response.json(response)); await settle(); expect(text()).not.toContain("return expired;");
});
it("does not show old report code while the selected report changes", async () => {
  render(); click("Read code for src/reset.ts"); await settle(); expect(text()).toContain("return expired;");
  id = "report-two"; request.mockResolvedValueOnce(Response.json({ error: "Not available" }, { status: 404 })); render();
  expect(text()).not.toContain("return expired;"); await settle(); expect(text()).toContain("Not available");
});
it("shows permission failures without implying missing implementation, and retries", async () => {
  request.mockResolvedValueOnce(Response.json({ error: "Repository access is unavailable." }, { status: 403 }));
  render(); click("Read code for src/reset.ts"); await settle();
  expect(text()).toContain("Repository access is unavailable"); expect(text()).not.toMatch(/not implemented/i);
  click("Retry referenced code"); await settle(); expect(text()).toContain("return expired;");
});
it("handles empty code honestly", async () => {
  response = { ...response, lines: [], totalLines: 0, truncated: false };
  render(); click("Read code for src/reset.ts"); await settle(); expect(text()).toContain("This file is empty at the recorded revision.");
});
it.each([{ path: "other.ts" }, { revision: "b".repeat(40) }, { reference: "unrelated:1" }, { lines: [{ number: -1, text: "untrusted-code" }] }])("rejects mismatched or malformed excerpt metadata (case %#)", async change => {
  response = { ...response, ...change }; render(); click("Read code for src/reset.ts"); await settle();
  expect(text()).toContain("Code could not be matched"); expect(text()).not.toContain("return expired;"); expect(text()).not.toContain("untrusted-code");
});
it("opens on mount for the cited-code reader and marks only the cited range, saying when it is outside the excerpt", async () => {
  const draw = (range: { startLine: number; endLine: number }) => { hooks.index = 0; tree = ReportCodeViewer({ item, reportId: id, runtime, initiallyOpen: true, range }); hooks.effects.splice(0).forEach(work => work()); };
  response = { ...response, lines: [24, 25, 26, 27].map(number => ({ number, text: `line ${number}` })) };
  draw({ startLine: 25, endLine: 26 }); expect(text()).toContain("Loading referenced code"); expect(request).toHaveBeenCalledTimes(1);
  for (let i = 0; i < 16; i++) await Promise.resolve(); draw({ startLine: 25, endLine: 26 });
  const marked = nodes().filter(node => String(node.props.className).includes("is-reference")).map(node => text(node));
  expect(marked.map(t => t.trim().split(/\s+/)[0])).toEqual(["25", "26"]);
  expect(text()).toContain("lines 25–26"); expect(text()).not.toContain("outside this excerpt");
  draw({ startLine: 90, endLine: 95 }); expect(text()).toMatch(/Cited lines\s*90\s*–\s*95\s*are outside this excerpt/);
  expect(request).toHaveBeenCalledTimes(1);
});

it('localizes report code controls without changing reference identity or requesting code on language selection',()=>{
 hooks.index=0;tree=ReportCodeViewer({item,reportId:id,runtime,locale:'ko'});expect(text()).toContain('코드 보기');expect(nodes().find(n=>n.type==='button')?.props['aria-label']).toBe('src/reset.ts 코드 보기');expect(request).not.toHaveBeenCalled();
 nodes().find(n=>n.type==='button')!.props.onClick();hooks.index=0;tree=ReportCodeViewer({item,reportId:id,runtime,locale:'ko'});expect(text()).toContain('코드 닫기');expect(text()).toContain('코드 불러오는 중');
});
it("lets a parent code pane own closing: no viewer toggle, one read when mounted", async () => {
  hooks.index = 0; tree = ReportCodeViewer({ item, reportId: id, runtime, paneOwned: true }); hooks.effects.splice(0).forEach(work => work());
  expect(nodes().some(node => node.type === "button" && /code for/.test(String(node.props["aria-label"] ?? "")))).toBe(false);
  expect(request).toHaveBeenCalledTimes(1);
  for (let i = 0; i < 16; i++) await Promise.resolve(); hooks.index = 0; tree = ReportCodeViewer({ item, reportId: id, runtime, paneOwned: true }); hooks.effects.splice(0).forEach(work => work());
  expect(text()).toContain("return expired;"); expect(request).toHaveBeenCalledTimes(1);
});

const base = "b".repeat(40);
const diffResponse = (diff: any) => ({ ...response, totalLines: 30, diff });
function renderCompared() { hooks.index = 0; tree = ReportCodeViewer({ item, reportId: id, runtime, paneOwned: true, compareBase: true }); hooks.effects.splice(0).forEach(work => work()); }
async function settleCompared() { for (let i = 0; i < 16; i++) await Promise.resolve(); renderCompared(); }
function clickText(label: string) { const button = nodes().find(node => node.type === "button" && text(node.props.children) === label); expect(button, label).toBeTruthy(); button.props.onClick(); renderCompared(); }
it("E97: asks for the base comparison and shows the changed lines first, then the full excerpt on request", async () => {
  response = diffResponse({ baseRevision: base, status: "modified", truncated: false, hunks: [{ lines: [
    { kind: "same", text: "const validator = pick();", oldNumber: 2, newNumber: 2 },
    { kind: "add", text: "if (route.content && validator === undefined) return { status: 415 };", newNumber: 3 },
    { kind: "del", text: "removedLine();", oldNumber: 3 }
  ] }] });
  renderCompared(); await settleCompared();
  expect(request.mock.calls[0][0]).toBe("/api/dashboard/report-code?reportId=report-one&reference=code%3A25&compare=base");
  expect(text()).toContain("Changed lines"); expect(text()).toContain(`compared with base ${base.slice(0, 7)}`);
  const lines = nodes().filter(node => typeof node.props.className === "string" && node.props.className.startsWith("report-diff-line "));
  expect(lines.map(node => node.props.className)).toEqual(["report-diff-line is-same", "report-diff-line is-add", "report-diff-line is-del"]);
  expect(text()).toContain("+"); expect(text()).toContain("−"); expect(text()).not.toContain("return expired;");
  clickText("Show full excerpt"); expect(text()).toContain("return expired;"); expect(text()).not.toContain("Changed lines");
  clickText("Show changed lines"); expect(text()).toContain("Changed lines");
});
it("E97: a new file (base 404) shows the full excerpt marked New file; no diff keeps today's view without an error", async () => {
  response = diffResponse({ baseRevision: base, status: "added", truncated: false, hunks: [] });
  renderCompared(); await settleCompared();
  expect(text()).toContain("New file"); expect(text()).toContain("return expired;"); expect(text()).not.toContain("Changed lines");
  hooks.slots = []; clearReportCodeCache(); response = { ...response, diff: undefined };
  renderCompared(); await settleCompared();
  expect(text()).not.toMatch(/New file|Changed lines|could not|unavailable/i); expect(text()).toContain("return expired;");
});
it("E97: a malformed diff is rejected like any malformed excerpt", async () => {
  response = diffResponse({ baseRevision: "main", status: "modified", truncated: false, hunks: [] });
  renderCompared(); await settleCompared();
  expect(text()).toContain("Code could not be matched to this report reference");
});
it("E97: without compareBase the request is unchanged", async () => {
  render(); click("Read code for src/reset.ts"); await settle();
  expect(request.mock.calls[0][0]).not.toContain("compare");
});
it("labels line numbers, empty files and diff signs in the report language", async () => {
  const draw = () => { hooks.index = 0; tree = ReportCodeViewer({ item, reportId: id, runtime, initiallyOpen: true, locale: "ko" }); hooks.effects.splice(0).forEach(work => work()); };
  draw(); for (let i = 0; i < 16; i++) await Promise.resolve(); draw();
  expect(nodes().find(node => node.props.className === "report-code-number")?.props["aria-label"]).toBe("25번 줄");
  expect(text()).not.toMatch(/Line \d/);
  clearReportCodeCache(); hooks.slots = []; id = "empty-ko"; response = { ...response, lines: [], totalLines: 0, truncated: false };
  draw(); for (let i = 0; i < 16; i++) await Promise.resolve(); draw();
  expect(text()).toContain("기록된 리비전에서 이 파일은 비어 있습니다."); expect(text()).not.toContain("This file is empty");
  clearReportCodeCache(); hooks.slots = []; id = "diff-ko";
  response = { ...response, lines: [{ number: 25, text: "return expired;" }], totalLines: 30, truncated: false, diff: { status: "modified", baseRevision: "b".repeat(40), truncated: false, hunks: [{ lines: [{ kind: "del", oldNumber: 25, text: "return valid;" }, { kind: "add", newNumber: 25, text: "return expired;" }] }] } };
  draw(); for (let i = 0; i < 16; i++) await Promise.resolve(); draw();
  const signs = nodes().filter(node => node.props.className === "report-diff-sign").map(node => node.props["aria-label"]);
  expect(signs).toEqual(["삭제됨", "추가됨"]);
});
