import { expect, it, vi } from "vitest";
import { dismissDetailsMenus } from "./details-menu";

// No DOM dependency: a menu is anything with `open`, `contains` and its summary.
function menu(inside: object[] = []) {
  const summary = { focus: vi.fn(), closest: (selector: string) => selector === "summary" ? summary : null };
  const self = { open: true, summary, contains: (target: unknown) => target === summary || inside.includes(target as object), querySelector: () => summary };
  return self;
}
const root = (...menus: Array<ReturnType<typeof menu>>) => ({ querySelectorAll: () => menus.filter(item => item.open) }) as unknown as Document;
const item = (matches: string | null = "button") => ({ closest: (selector: string) => selector === "summary" ? null : matches ? {} : null });
const send = (doc: Document, type: string, target: unknown, key?: string) => dismissDetailsMenus(doc, { type, target: target as EventTarget, key });

it("closes an open menu on a press or focus outside it, without moving focus", () => {
  for (const type of ["pointerdown", "focusin"]) {
    const tools = menu();
    expect(send(root(tools), type, {})).toBe(1);
    expect(tools.open).toBe(false);
    expect(tools.summary.focus).not.toHaveBeenCalled();
  }
});

it("leaves the menu open for a press or focus inside it, so the trigger keeps its own toggle", () => {
  const choice = item(), tools = menu([choice]);
  expect(send(root(tools), "pointerdown", tools.summary)).toBe(0);
  expect(send(root(tools), "focusin", choice)).toBe(0);
  expect(tools.open).toBe(true);
});

it("keeps one menu open at a time: pressing another menu's trigger closes the first", () => {
  const picker = menu(), tools = menu();
  expect(send(root(picker, tools), "pointerdown", tools.summary)).toBe(1);
  expect([picker.open, tools.open]).toEqual([false, true]);
});

it("closes on Escape and returns focus to the trigger; other keys do nothing", () => {
  const tools = menu();
  expect(send(root(tools), "keydown", {}, "a")).toBe(0);
  expect(tools.open).toBe(true);
  expect(send(root(tools), "keydown", {}, "Escape")).toBe(1);
  expect(tools.open).toBe(false);
  expect(tools.summary.focus).toHaveBeenCalledTimes(1);
});

it("closes after a button or link in the menu is chosen and returns focus to the trigger", () => {
  const choice = item(), tools = menu([choice]);
  expect(send(root(tools), "click", choice)).toBe(1);
  expect(tools.open).toBe(false);
  expect(tools.summary.focus).toHaveBeenCalledTimes(1);
});

it("does not close for a click on plain content or on the trigger itself", () => {
  const text = item(null), tools = menu([text]);
  expect(send(root(tools), "click", text)).toBe(0);
  expect(send(root(tools), "click", tools.summary)).toBe(0);
  expect(tools.open).toBe(true);
});

it("does nothing when no menu is open", () => {
  const tools = menu(); tools.open = false;
  expect(send(root(tools), "pointerdown", {})).toBe(0);
  expect(send(root(tools), "keydown", {}, "Escape")).toBe(0);
});
