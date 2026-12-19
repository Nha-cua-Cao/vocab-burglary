import { useCallback, useEffect, useId, useRef, type KeyboardEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { CrossIcon } from './icons';
import { IconButton } from './Button';
import { GlassPanel } from './GlassPanel';
import { ScrollArea } from './ScrollArea';
import { FOCUSABLE_SELECTOR, nextTrapIndex } from './focus';
import { cx } from './cx';
import s from './design.module.css';

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  /** Accessible label for the close button (must come from i18n). */
  closeLabel: string;
  /** When false, Esc / backdrop click / the close button do nothing. */
  dismissible?: boolean;
  wide?: boolean;
  footer?: ReactNode;
  children: ReactNode;
}

/**
 * Portal dialog with a focus trap. Only the dialog mounts/unmounts: the page behind it is never touched,
 * so its state survives opening and closing.
 */
export function Modal({ open, onClose, title, closeLabel, dismissible = true, wide = false, footer, children }: ModalProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const restoreRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;
    restoreRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const dialog = dialogRef.current;
    const first = dialog?.querySelector<HTMLElement>(FOCUSABLE_SELECTOR);
    (first ?? dialog)?.focus();
    return () => restoreRef.current?.focus();
  }, [open]);

  const onKeyDown = useCallback(
    (e: KeyboardEvent<HTMLDivElement>) => {
      if (e.key === 'Escape') {
        if (dismissible) {
          e.stopPropagation();
          onClose();
        }
        return;
      }
      if (e.key !== 'Tab') return;
      const dialog = dialogRef.current;
      if (!dialog) return;
      const items = [...dialog.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)];
      if (items.length === 0) {
        e.preventDefault();
        dialog.focus();
        return;
      }
      const idx = nextTrapIndex(items.length, items.indexOf(document.activeElement as HTMLElement), e.shiftKey);
      const atEdge = e.shiftKey ? idx === items.length - 1 : idx === 0;
      // Only intercept when focus would leave the dialog, or when focus is outside it.
      if (atEdge || !dialog.contains(document.activeElement)) {
        e.preventDefault();
        items[idx]?.focus();
      }
    },
    [dismissible, onClose],
  );

  if (!open) return null;

  return createPortal(
    <div
      className={s.backdrop}
      onMouseDown={e => {
        if (dismissible && e.target === e.currentTarget) onClose();
      }}
    >
      <GlassPanel
        padding="none"
        className={cx(s.dialog, wide && s.dialogWide)}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onKeyDown={onKeyDown}
      >
        <div ref={dialogRef} className={s.dialogInner} tabIndex={-1}>
          <div className={s.dialogHead}>
            <h2 id={titleId} className={s.dialogTitle}>
              {title}
            </h2>
            {dismissible && (
              <IconButton label={closeLabel} variant="ghost" size="s" onClick={onClose}>
                <CrossIcon size={16} />
              </IconButton>
            )}
          </div>
          <ScrollArea className={s.dialogBody}>{children}</ScrollArea>
          {footer && <div className={s.dialogFoot}>{footer}</div>}
        </div>
      </GlassPanel>
    </div>,
    document.body,
  );
}
