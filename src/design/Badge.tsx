import type { HTMLAttributes } from 'react';
import { cx } from './cx';
import s from './design.module.css';

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: 'neutral' | 'aqua' | 'success' | 'gold' | 'danger';
}

export function Badge({ tone = 'neutral', className, ...rest }: BadgeProps) {
  return <span className={cx(s.badge, tone !== 'neutral' && s[`badge_${tone}`], className)} {...rest} />;
}
