import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { paginateMascotText } from '../engine/mascot-paging';
import type { MascotScripts } from '../data/types';
import { placeBubble, ringRect, scrollDeltaIntoView, shouldRunTutorial } from './layout';
import { fillStep, pickVariant } from './MascotProvider';
import { MascotQueue } from './queue';

type Req = { kind: 'tutorial' | 'say' | 'explain'; n: number };
const req = (kind: Req['kind'], n: number): Req => ({ kind, n });

describe('MascotQueue', () => {
  it('shows one request at a time in FIFO order and resolves each when closed', async () => {
    const q = new MascotQueue<Req>();
    const order: number[] = [];
    const p1 = q.enqueue(req('say', 1)).then(() => order.push(1));
    const p2 = q.enqueue(req('say', 2)).then(() => order.push(2));
    const p3 = q.enqueue(req('tutorial', 3)).then(() => order.push(3));
    expect(q.getSnapshot().current?.n).toBe(1);
    expect(q.pending).toBe(2);

    q.close();
    await p1;
    expect(q.getSnapshot().current?.n).toBe(2);
    q.close();
    await p2;
    expect(q.getSnapshot().current?.n).toBe(3);
    q.close();
    await Promise.all([p3]);
    expect(order).toEqual([1, 2, 3]);
    expect(q.getSnapshot().current).toBeNull();
    q.close(); // closing an empty queue is harmless
  });

  it('explain replaces an open explanation but queues behind anything else', async () => {
    const q = new MascotQueue<Req>();
    const first = q.enqueueReplacing(req('explain', 1), 'explain');
    const second = q.enqueueReplacing(req('explain', 2), 'explain');
    await first; // replaced => resolved
    expect(q.getSnapshot().current?.n).toBe(2);
    expect(q.pending).toBe(0);

    const say = q.enqueue(req('say', 3));
    expect(q.pending).toBe(1);
    q.close();
    await second;
    expect(q.getSnapshot().current?.n).toBe(3);

    const third = q.enqueueReplacing(req('explain', 4), 'explain'); // current is a `say`: must wait
    expect(q.getSnapshot().current?.n).toBe(3);
    q.close();
    await say;
    expect(q.getSnapshot().current?.n).toBe(4);
    q.close();
    await third;
  });

  it('notifies subscribers and bumps the serial on every change', () => {
    const q = new MascotQueue<Req>();
    const listener = vi.fn();
    const off = q.subscribe(listener);
    const before = q.getSnapshot().serial;
    void q.enqueue(req('say', 1));
    q.close();
    expect(listener).toHaveBeenCalledTimes(2);
    expect(q.getSnapshot().serial).toBe(before + 2);
    off();
    void q.enqueue(req('say', 2));
    expect(listener).toHaveBeenCalledTimes(2);
  });
});

describe('shouldRunTutorial', () => {
  it('runs once, respects the global switch, and force replays', () => {
    expect(shouldRunTutorial(undefined, false, false)).toBe(true);
    expect(shouldRunTutorial({ status: 'completed' }, false, false)).toBe(false);
    expect(shouldRunTutorial({ status: 'skipped' }, false, false)).toBe(false);
    expect(shouldRunTutorial(undefined, true, false)).toBe(false);
    expect(shouldRunTutorial({ status: 'completed' }, true, true)).toBe(true);
  });
});

describe('placeBubble', () => {
  const viewport = { width: 1366, height: 768 };
  const bubble = { width: 560, height: 200 };
  const target = { left: 600, top: 300, width: 100, height: 50 };

  it('places the bubble on the requested side of the target', () => {
    expect(placeBubble(target, bubble, viewport, 'bottom')).toEqual({ left: 600 + 50 - 280, top: 300 + 50 + 16 });
    expect(placeBubble(target, bubble, viewport, 'top')).toEqual({ left: 370, top: 300 - 16 - 200 });
    expect(placeBubble(target, bubble, viewport, 'right').left).toBe(600 + 100 + 16);
    expect(placeBubble(target, bubble, viewport, 'left').left).toBe(600 - 16 - 560);
  });

  it('flips to the opposite side when the preferred side does not fit', () => {
    const low = { left: 600, top: 650, width: 100, height: 50 };
    expect(placeBubble(low, bubble, viewport, 'bottom').top).toBe(650 - 16 - 200);
  });

  it('centres without a target and docks reactions at the bottom', () => {
    expect(placeBubble(null, bubble, viewport, 'center')).toEqual({ left: 403, top: 284 });
    const dock = placeBubble(null, bubble, viewport, 'dock');
    expect(dock.left).toBe(403);
    expect(dock.top + bubble.height).toBeLessThanOrEqual(768);
  });

  it('always stays inside the viewport (390×844 phone, target at the edge)', () => {
    const phone = { width: 390, height: 844 };
    const narrow = { width: 366, height: 260 };
    for (const placement of ['top', 'bottom', 'left', 'right', 'center'] as const) {
      for (const t of [{ left: 0, top: 0, width: 80, height: 40 }, { left: 330, top: 800, width: 60, height: 40 }, { left: 150, top: 400, width: 90, height: 90 }]) {
        const p = placeBubble(t, narrow, phone, placement);
        expect(p.left).toBeGreaterThanOrEqual(12);
        expect(p.top).toBeGreaterThanOrEqual(12);
        expect(p.left + narrow.width).toBeLessThanOrEqual(phone.width - 12);
        expect(p.top + narrow.height).toBeLessThanOrEqual(phone.height - 12);
      }
    }
  });
});

describe('scrollDeltaIntoView / ringRect', () => {
  const container = { left: 0, top: 100, width: 400, height: 300 };
  it('returns 0 when the target is visible, otherwise the signed distance', () => {
    expect(scrollDeltaIntoView({ left: 0, top: 200, width: 50, height: 50 }, container)).toBe(0);
    expect(scrollDeltaIntoView({ left: 0, top: 90, width: 50, height: 50 }, container)).toBe(90 - (100 + 24));
    expect(scrollDeltaIntoView({ left: 0, top: 380, width: 50, height: 50 }, container)).toBe(430 - (400 - 24));
  });
  it('aligns the top of a target taller than the container', () => {
    expect(scrollDeltaIntoView({ left: 0, top: 300, width: 50, height: 900 }, container)).toBe(300 - 124);
  });
  it('inflates the ring', () => {
    expect(ringRect({ left: 10, top: 10, width: 20, height: 20 }, 6)).toEqual({ left: 4, top: 4, width: 32, height: 32 });
  });
});

describe('message helpers', () => {
  it('picks a variant with the rng and fills placeholders in text and pages', () => {
    expect(pickVariant(['a', 'b', 'c'], () => 0.99)).toBe('c');
    expect(pickVariant([], () => 0.5)).toBeUndefined();
    const step = fillStep({ character: 'dog', pose: 'happy', text: '{score}/{total}', pages: ['{score} a', 'b {total}'] }, { score: 4, total: 5 });
    expect(step).toMatchObject({ text: '4/5', pages: ['4 a', 'b 5'] });
  });
});

describe('sample mascot script pagination', () => {
  const scripts = JSON.parse(readFileSync(join(process.cwd(), 'public', 'data', 'mascot', 'vi.json'), 'utf8')) as MascotScripts;
  const options = { locale: 'vi', maxChars: 160, minLastPage: 40 };
  const step = (tutorial: string, id: string) => scripts.tutorials[tutorial]!.steps.find(s => s.id === id)!;

  it('course-1 uses the author’s 3 pages', () => {
    const pages = paginateMascotText(step('course', 'course-1'), options);
    expect(pages).toHaveLength(3);
    expect(pages).toEqual(step('course', 'course-1').pages);
  });

  it('l3a-2 (no pages) is auto-split into 3 pages', () => {
    const s = step('lesson3Phase1', 'l3a-2');
    expect(s.pages).toBeUndefined();
    const pages = paginateMascotText(s, options);
    expect(pages).toHaveLength(3);
    expect(pages.every(p => p.length <= 160)).toBe(true);
  });

  it('every step references a known character and every placeholder message has variants', () => {
    const chars = new Set(Object.keys(scripts.characters));
    for (const t of Object.values(scripts.tutorials)) for (const st of t.steps) expect(chars.has(st.character)).toBe(true);
    for (const m of Object.values(scripts.messages)) expect(m.variants.length).toBeGreaterThan(0);
  });
});
