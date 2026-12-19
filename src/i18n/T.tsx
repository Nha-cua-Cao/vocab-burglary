import { useT } from './context';
import type { TParams } from './translate';

/** `<T k="common.continue" />`: renders a translated string as a text node. */
export function T({ k, params }: { k: string; params?: TParams }) {
  return <>{useT()(k, params)}</>;
}
