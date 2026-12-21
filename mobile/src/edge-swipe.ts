/** iOS has no Back button: a swipe in from the left edge does what Android Back does.
 *  Only a mostly horizontal swipe that starts at the very edge counts, so scrolling and
 *  in-page horizontal lists are left alone. */
export const EDGE_START_PX = 24;
export const EDGE_MIN_TRAVEL_PX = 72;

type Point = { x: number; y: number };

/** True when a touch that began at `start` and is now at `now` is an edge swipe back. */
export function isEdgeSwipeBack(start: Point, now: Point): boolean {
  if (start.x > EDGE_START_PX) return false;
  const dx = now.x - start.x, dy = Math.abs(now.y - start.y);
  return dx >= EDGE_MIN_TRAVEL_PX && dy * 2 <= dx;
}

type TouchTarget = Pick<Window, 'addEventListener' | 'removeEventListener'>;

/** Calls `onBack` once per qualifying edge swipe. Returns the remover. */
export function listenEdgeSwipeBack(onBack: () => void, target: TouchTarget | undefined = typeof window === 'undefined' ? undefined : window): () => void {
  if (!target) return () => undefined;
  let start: Point | undefined;
  const begin = (event: TouchEvent) => {
    const touch = event.touches[0];
    start = event.touches.length === 1 && touch ? { x: touch.clientX, y: touch.clientY } : undefined;
  };
  const move = (event: TouchEvent) => {
    const touch = event.touches[0];
    if (!start || !touch) return;
    if (isEdgeSwipeBack(start, { x: touch.clientX, y: touch.clientY })) { start = undefined; onBack(); }
  };
  const end = () => { start = undefined; };
  target.addEventListener('touchstart', begin as EventListener, { passive: true });
  target.addEventListener('touchmove', move as EventListener, { passive: true });
  target.addEventListener('touchend', end, { passive: true });
  target.addEventListener('touchcancel', end, { passive: true });
  return () => {
    target.removeEventListener('touchstart', begin as EventListener);
    target.removeEventListener('touchmove', move as EventListener);
    target.removeEventListener('touchend', end);
    target.removeEventListener('touchcancel', end);
  };
}
