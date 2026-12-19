import { cloneElement, useId, type ReactElement } from 'react';
import s from './design.module.css';

export interface TooltipProps {
  text: string;
  /** A single focusable element; it receives aria-describedby. */
  children: ReactElement<{ 'aria-describedby'?: string }>;
}

export function Tooltip({ text, children }: TooltipProps) {
  const id = useId();
  return (
    <span className={s.tipWrap}>
      {cloneElement(children, { 'aria-describedby': id })}
      <span id={id} role="tooltip" className={s.tip}>
        {text}
      </span>
    </span>
  );
}
