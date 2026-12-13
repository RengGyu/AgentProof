"use client";
import { useEffect } from "react";

/**
 * Light dismissal for menu-like disclosures: `<details data-menu>`.
 * An open menu closes on a press outside it, when focus moves outside it, on Escape,
 * and after a button or link inside it is chosen. Escape and a choice return focus to
 * the menu's own trigger. Setting `open` fires `toggle`, so a React-controlled menu follows.
 * A reading fold never carries `data-menu` and is left alone.
 */
const OPEN_MENUS = "details[data-menu][open]";
type MenuRoot = Pick<Document, "querySelectorAll">;
type MenuEvent = { type: string; target: EventTarget | null; key?: string };

function close(menu: HTMLDetailsElement, focusTrigger: boolean) {
  menu.open = false;
  if (focusTrigger) menu.querySelector<HTMLElement>("summary")?.focus();
}

/** Applies one document event to the open menus; returns how many it closed. */
export function dismissDetailsMenus(root: MenuRoot, event: MenuEvent): number {
  const menus = [...root.querySelectorAll<HTMLDetailsElement>(OPEN_MENUS)];
  if (!menus.length) return 0;
  const target = event.target as Element | null;
  if (event.type === "keydown") {
    if (event.key !== "Escape") return 0;
    menus.forEach((menu, index) => close(menu, index === menus.length - 1));
    return menus.length;
  }
  if (event.type === "click") {
    // The choice's own handler has already run; the trigger itself keeps its native toggle.
    const chosen = menus.filter(menu => menu.contains(target) && !target?.closest?.("summary") && target?.closest?.("button, a[href]"));
    chosen.forEach(menu => close(menu, true));
    return chosen.length;
  }
  const outside = menus.filter(menu => !menu.contains(target));
  outside.forEach(menu => close(menu, false));
  return outside.length;
}

/** Mount once per screen; every `<details data-menu>` under the document is covered. */
export function useDetailsMenuDismissal() {
  useEffect(() => {
    if (typeof document === "undefined") return;
    const handle = (event: Event) => { dismissDetailsMenus(document, event as unknown as MenuEvent); };
    const types = ["pointerdown", "focusin", "keydown", "click"] as const;
    for (const type of types) document.addEventListener(type, handle);
    return () => { for (const type of types) document.removeEventListener(type, handle); };
  }, []);
}
