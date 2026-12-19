import type { InputHTMLAttributes, ReactNode } from 'react';
import { cx } from './cx';
import s from './design.module.css';

export interface ToggleProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'onChange' | 'checked'> {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: ReactNode;
}

export function Toggle({ checked, onChange, label, className, ...rest }: ToggleProps) {
  return (
    <label className={cx(s.toggle, className)}>
      <input
        {...rest}
        type="checkbox"
        role="switch"
        className={s.toggleInput}
        checked={checked}
        onChange={e => onChange(e.target.checked)}
      />
      <span className={s.toggleTrack} aria-hidden="true">
        <span className={s.toggleThumb} />
      </span>
      <span>{label}</span>
    </label>
  );
}
