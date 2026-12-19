import { useEffect } from 'react';
import type { TParams } from '../i18n/translate';
import { useMascot } from './context';

/**
 * Declarative helper: shows the reaction `messageKey` through the mascot layer when it mounts
 * (the provider de-duplicates identical pending requests, e.g. React StrictMode's double effects).
 */
export function MascotBubble({ messageKey, params }: { messageKey: string; params?: TParams }) {
  const { say } = useMascot();
  const serialized = JSON.stringify(params ?? {});
  useEffect(() => {
    void say(messageKey, JSON.parse(serialized) as TParams);
  }, [say, messageKey, serialized]);
  return null;
}
