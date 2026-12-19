import { useRef, useState, type PointerEvent } from 'react';
import { rubberBand, swipeDirection } from './deck';

const DRAG_START_PX = 8;

/**
 * Horizontal swipe for a card stage: the card follows the pointer with a rubber-band effect and a drag of
 * at least 60px calls `go(±1)`. A movement below 8px stays a plain click.
 */
export function useSwipe(index: number, total: number, go: (dir: -1 | 1) => void) {
  const [drag, setDrag] = useState<number | null>(null);
  const gesture = useRef<{ x: number; id: number; active: boolean } | null>(null);

  const onPointerDown = (e: PointerEvent<HTMLElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    gesture.current = { x: e.clientX, id: e.pointerId, active: false };
  };

  const onPointerMove = (e: PointerEvent<HTMLElement>) => {
    const g = gesture.current;
    if (!g || g.id !== e.pointerId) return;
    const dx = e.clientX - g.x;
    if (!g.active) {
      if (Math.abs(dx) < DRAG_START_PX) return;
      g.active = true;
      e.currentTarget.setPointerCapture(e.pointerId); // from here on it is a swipe, not a click
    }
    setDrag(dx);
  };

  const end = (e: PointerEvent<HTMLElement>, commit: boolean) => {
    const g = gesture.current;
    if (!g || g.id !== e.pointerId) return;
    gesture.current = null;
    if (g.active && commit) {
      const dir = swipeDirection(e.clientX - g.x);
      if (dir !== 0) go(dir);
    }
    setDrag(null);
  };

  const atEdge = drag !== null && ((drag > 0 && index === 0) || (drag < 0 && index === total - 1));

  return {
    dragging: drag !== null,
    /** Pixels to translate the card by, or null when idle. */
    offset: drag === null ? null : rubberBand(drag, atEdge),
    handlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp: (e: PointerEvent<HTMLElement>) => end(e, true),
      onPointerCancel: (e: PointerEvent<HTMLElement>) => end(e, false),
    },
  };
}
