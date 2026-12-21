import { describe, expect, it, vi } from 'vitest';
import { isEdgeSwipeBack, listenEdgeSwipeBack } from './edge-swipe';

describe('isEdgeSwipeBack', () => {
  it('accepts a horizontal swipe from the left edge', () => expect(isEdgeSwipeBack({ x: 5, y: 300 }, { x: 90, y: 320 })).toBe(true));
  it('ignores swipes that start away from the edge', () => expect(isEdgeSwipeBack({ x: 60, y: 300 }, { x: 200, y: 300 })).toBe(false));
  it('ignores short or mostly vertical moves', () => {
    expect(isEdgeSwipeBack({ x: 5, y: 300 }, { x: 40, y: 300 })).toBe(false);
    expect(isEdgeSwipeBack({ x: 5, y: 300 }, { x: 90, y: 400 })).toBe(false);
  });
});

describe('listenEdgeSwipeBack', () => {
  const touch = (x: number, y: number, count = 1) => ({ touches: Array.from({ length: count }, () => ({ clientX: x, clientY: y })) }) as unknown as TouchEvent;
  function target() {
    const handlers: Record<string, (event: TouchEvent) => void> = {};
    return { handlers, addEventListener: vi.fn((name: string, fn: (event: TouchEvent) => void) => { handlers[name] = fn; }), removeEventListener: vi.fn() };
  }

  it('fires once per swipe and stops after removal', () => {
    const t = target(), onBack = vi.fn();
    const stop = listenEdgeSwipeBack(onBack, t as never);
    t.handlers.touchstart!(touch(4, 200));
    t.handlers.touchmove!(touch(50, 205));
    t.handlers.touchmove!(touch(100, 210));
    t.handlers.touchmove!(touch(160, 215));
    expect(onBack).toHaveBeenCalledTimes(1);
    stop();
    expect(t.removeEventListener).toHaveBeenCalledTimes(4);
  });

  it('ignores two-finger touches', () => {
    const t = target(), onBack = vi.fn();
    listenEdgeSwipeBack(onBack, t as never);
    t.handlers.touchstart!(touch(4, 200, 2));
    t.handlers.touchmove!(touch(160, 200));
    expect(onBack).not.toHaveBeenCalled();
  });
});
