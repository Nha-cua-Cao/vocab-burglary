import { generateSessionOrder, type GeneratedOrder, type Schedule } from './session-order';

export interface OrderRequest {
  unitCount: number;
  schedule: Schedule;
  timeBudgetMs: number;
  seed?: number;
}

export interface OrderResponse {
  result: GeneratedOrder | null;
}

interface WorkerScope {
  onmessage: ((e: MessageEvent<OrderRequest>) => void) | null;
  postMessage(message: OrderResponse): void;
}

/** Runs the (CPU-heavy) RandomWalk search off the main thread so the UI never freezes. */
const scope = self as unknown as WorkerScope;
scope.onmessage = e => {
  const { unitCount, schedule, timeBudgetMs, seed } = e.data;
  scope.postMessage({ result: generateSessionOrder(unitCount, { schedule, timeBudgetMs, seed }) });
};
