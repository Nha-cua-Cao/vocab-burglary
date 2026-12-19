import type { HTMLAttributes } from 'react';
import { cx } from './cx';

/** The only element that scrolls: thin translucent scrollbars come from the global `.scroll` class. */
export function ScrollArea({ className, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cx('scroll', className)} {...rest} />;
}
