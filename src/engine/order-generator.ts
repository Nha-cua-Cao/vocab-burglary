import { generateSessionOrder, type GeneratedOrder } from './session-order';
import type { OrderRequest, OrderResponse } from './session-order.worker';

export type OrderGenerator = (req: OrderRequest) => Promise<GeneratedOrder | null>;

/** Fallback when Web Workers are unavailable: search in 40 ms slices, yielding to the UI in between. */
export const generateOnMainThread: OrderGenerator = async ({ unitCount, schedule, timeBudgetMs, seed }) => {
  const start = performance.now();
  let slice = 0;
  while (performance.now() - start < timeBudgetMs) {
    const result = generateSessionOrder(unitCount, {
      schedule,
      timeBudgetMs: Math.min(40, Math.max(1, timeBudgetMs - (performance.now() - start))),
      seed: seed === undefined ? undefined : seed + slice++,
    });
    if (result) return result;
    await new Promise<void>(resolve => setTimeout(resolve, 0));
  }
  return null;
};

/** Generates an order in a Web Worker; falls back to time-sliced main-thread search if the worker fails. */
export const generateOrderInWorker: OrderGenerator = req => {
  if (typeof Worker === 'undefined') return generateOnMainThread(req);
  return new Promise<GeneratedOrder | null>(resolve => {
    let worker: Worker;
    try {
      worker = new Worker(new URL('./session-order.worker.ts', import.meta.url), { type: 'module' });
    } catch {
      resolve(generateOnMainThread(req));
      return;
    }
    // The worker enforces req.timeBudgetMs itself; this guard only covers a worker that never answers.
    const guard = setTimeout(() => {
      worker.terminate();
      resolve(null);
    }, req.timeBudgetMs + 5000);
    worker.onmessage = (e: MessageEvent<OrderResponse>) => {
      clearTimeout(guard);
      worker.terminate();
      resolve(e.data.result);
    };
    worker.onerror = () => {
      clearTimeout(guard);
      worker.terminate();
      resolve(generateOnMainThread(req));
    };
    worker.postMessage(req);
  });
};
