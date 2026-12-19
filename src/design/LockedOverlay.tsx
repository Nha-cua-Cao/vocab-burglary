import type { HTMLAttributes, ReactNode } from 'react';
import { LockIcon } from './icons';
import { cx } from './cx';
import s from './design.module.css';

export interface LockedOverlayProps extends HTMLAttributes<HTMLDivElement> {
  locked: boolean;
  /** Message shown over the frosted cover (from i18n). */
  message: string;
  children: ReactNode;
}

/** Frosted cover that keeps the layout space of its children. Children are made inert while locked. */
export function LockedOverlay({ locked, message, children, className, ...rest }: LockedOverlayProps) {
  return (
    <div className={cx(s.lockedHost, className)} {...rest}>
      <div inert={locked} aria-hidden={locked || undefined} style={{ height: '100%' }}>
        {children}
      </div>
      {locked && (
        <div className={s.locked} role="group" aria-label={message}>
          <span className={s.lockedIcon}>
            <LockIcon size={26} />
          </span>
          <span>{message}</span>
        </div>
      )}
    </div>
  );
}
