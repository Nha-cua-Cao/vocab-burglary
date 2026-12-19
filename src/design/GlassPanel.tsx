import type { HTMLAttributes } from 'react';
import { cx } from './cx';
import s from './design.module.css';

export interface GlassPanelProps extends HTMLAttributes<HTMLDivElement> {
  padding?: 'none' | 's' | 'm' | 'l';
}

export function GlassPanel({ padding = 'm', className, ...rest }: GlassPanelProps) {
  const pad = padding === 's' ? s.padS : padding === 'm' ? s.padM : padding === 'l' ? s.padL : undefined;
  return <div className={cx(s.glass, pad, className)} {...rest} />;
}
