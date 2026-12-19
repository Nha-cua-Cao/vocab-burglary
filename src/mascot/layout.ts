import type { MascotPlacement } from '../data/types';
import type { TutorialRecord } from '../storage/types';

export interface Rect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface Size {
  width: number;
  height: number;
}

/** A tutorial runs only if it was not completed/skipped before and tutorials are not disabled. `force` replays it. */
export function shouldRunTutorial(record: Pick<TutorialRecord, 'status'> | undefined, disabled: boolean, force: boolean): boolean {
  if (force) return true;
  return !disabled && !record;
}

const clamp = (v: number, min: number, max: number) => Math.min(Math.max(v, min), Math.max(min, max));

/**
 * Top-left position of the bubble.
 *  - no target: `center` centres it; anything else docks it at the bottom centre of the viewport;
 *  - with a target: next to it on the requested side, flipped to the opposite side when it does not fit;
 * always clamped inside the viewport.
 */
export function placeBubble(
  target: Rect | null,
  bubble: Size,
  viewport: Size,
  placement: MascotPlacement | 'dock' = 'bottom',
  gap = 16,
  margin = 12,
): { left: number; top: number } {
  const fit = (left: number, top: number) => ({
    left: clamp(left, margin, viewport.width - bubble.width - margin),
    top: clamp(top, margin, viewport.height - bubble.height - margin),
  });

  if (!target || placement === 'center' || placement === 'dock') {
    if (placement === 'dock') return fit((viewport.width - bubble.width) / 2, viewport.height - bubble.height - margin * 2);
    return fit((viewport.width - bubble.width) / 2, (viewport.height - bubble.height) / 2);
  }

  const cx = target.left + target.width / 2 - bubble.width / 2;
  const cy = target.top + target.height / 2 - bubble.height / 2;
  const spots = {
    top: { left: cx, top: target.top - gap - bubble.height },
    bottom: { left: cx, top: target.top + target.height + gap },
    left: { left: target.left - gap - bubble.width, top: cy },
    right: { left: target.left + target.width + gap, top: cy },
  };
  const fits = (p: { left: number; top: number }) =>
    p.left >= margin && p.top >= margin && p.left + bubble.width <= viewport.width - margin && p.top + bubble.height <= viewport.height - margin;
  const opposite = { top: 'bottom', bottom: 'top', left: 'right', right: 'left' } as const;
  const order = [placement, opposite[placement], 'bottom', 'top', 'right', 'left'] as const;
  const chosen = order.find(side => fits(spots[side])) ?? placement;
  return fit(spots[chosen].left, spots[chosen].top);
}

/** How far (px, signed) the container must scroll so that `target` is visible with `padding` to spare. */
export function scrollDeltaIntoView(target: Rect, container: Rect, padding = 24): number {
  const above = target.top - (container.top + padding);
  const below = target.top + target.height - (container.top + container.height - padding);
  if (target.height + padding * 2 > container.height) return above;
  if (above < 0) return above;
  if (below > 0) return below;
  return 0;
}

/** Highlight ring around a target. */
export function ringRect(target: Rect, pad = 6): Rect {
  return { left: target.left - pad, top: target.top - pad, width: target.width + pad * 2, height: target.height + pad * 2 };
}
