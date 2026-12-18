/** Screen history for the app shell. Android Back (button or edge-swipe gesture) closes the top entry;
 *  only the root entry is left to exit the app. */
export type ScreenStack<T> = readonly T[];

/** Opening a screen already in the history returns to that entry instead of stacking a second copy,
 *  so welcome → privacy → terms → privacy goes back to welcome, never round a privacy ↔ terms loop. */
export function openScreen<T>(stack: ScreenStack<T>, next: T): T[] {
  const at = stack.indexOf(next);
  return at >= 0 ? stack.slice(0, at + 1) : [...stack, next];
}

/** The entry under the top one, or the root itself when nothing is above it. */
export function closeScreen<T>(stack: ScreenStack<T>): T[] {
  return stack.length > 1 ? stack.slice(0, -1) : [...stack];
}

export function topScreen<T>(stack: ScreenStack<T>): T {
  return stack[stack.length - 1]!;
}

/** One open layer: Back presses its own close control. */
export type BackLayer = { id: string; close: () => void };

/** Closes the top layer (layers are listed top first). Returns false at the root: nothing was open. */
export function closeTopLayer(layers: readonly BackLayer[]): boolean {
  const top = layers[0];
  if (!top) return false;
  top.close();
  return true;
}

/** Workspace layers that live inside shared screens, top first, each found by its own close control. */
export const WORKSPACE_LAYER_CONTROLS: ReadonlyArray<{ id: string; selector: string }> = [
  { id: 'code-list', selector: 'dialog.report-code-sheet[open] .report-code-sheet-close' },
  { id: 'menu', selector: 'details[data-menu][open] > summary' },
  { id: 'analysis-confirm', selector: '.analyze-confirm [data-confirm-action="cancel"]' },
  { id: 'code-view', selector: '.report-code-close' },
  { id: 'private-choice', selector: '.analysis-choice-actions > .dashboard-text-action:not(:disabled)' },
  { id: 'generate-confirm', selector: '.dashboard-shelf-confirm .dashboard-text-action' },
  { id: 'inbox', selector: '.inbox-back' },
  { id: 'inbox-toggle', selector: '.dashboard-inbox-action[aria-expanded="true"]' },
  { id: 'settings', selector: '.settings-back' },
  { id: 'report', selector: '[data-report-action="back"]' }
];

type Finder = { querySelectorAll?: (selector: string) => ArrayLike<HTMLElement>; querySelector?: (selector: string) => HTMLElement | null };
/** A control inside a hidden part of the page is not an open layer. */
function shown(element: HTMLElement): boolean {
  return typeof element.closest !== 'function' || !element.closest('[hidden]');
}
/** The workspace's open layers as they stand in the page, top first. */
export function workspaceLayers(root: Finder | undefined = typeof document === 'undefined' ? undefined : document): BackLayer[] {
  if (!root) return [];
  const layers: BackLayer[] = [];
  for (const { id, selector } of WORKSPACE_LAYER_CONTROLS) {
    const candidates = root.querySelectorAll ? Array.from(root.querySelectorAll(selector)) : [root.querySelector?.(selector)].filter((item): item is HTMLElement => Boolean(item));
    const control = candidates.find(shown);
    if (control) layers.push({ id, close: () => control.click() });
  }
  return layers;
}
