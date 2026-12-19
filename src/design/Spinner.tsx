import { cx } from './cx';
import s from './design.module.css';

export interface SpinnerProps {
  size?: number;
  /** Accessible label; omit when the spinner is decorative (e.g. inside a loading button). */
  label?: string;
  className?: string;
}

export function Spinner({ size = 20, label, className }: SpinnerProps) {
  return (
    <span
      className={cx(s.spinner, className)}
      style={{ width: size, height: size, borderWidth: Math.max(2, Math.round(size / 8)) }}
      role={label ? 'status' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    />
  );
}
