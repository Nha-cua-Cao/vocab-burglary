import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import type { MascotStep } from '../data/types';
import { Button, IconButton } from '../design/Button';
import { GlassPanel } from '../design/GlassPanel';
import { ArrowLeftIcon, ArrowRightIcon } from '../design/icons';
import { cx } from '../design/cx';
import { paginateMascotText } from '../engine/mascot-paging';
import { useT } from '../i18n/context';
import { placeBubble, ringRect, scrollDeltaIntoView, type Rect } from './layout';
import s from './mascot.module.css';
import type { MascotRequest, TutorialOutcome } from './types';
import type { QueueSnapshot } from './queue';

export interface MascotLayerProps {
  snapshot: QueueSnapshot<MascotRequest>;
  /** Closes a `say` / `explain` bubble. */
  onClose: () => void;
  /** Ends a tutorial (persisting its outcome is the caller's job). */
  onTutorialEnd: (id: string, outcome: TutorialOutcome, disableAll: boolean) => void;
}

/** Renders the request that is currently at the front of the queue (at most one bubble at a time). */
export function MascotLayer({ snapshot, onClose, onTutorialEnd }: MascotLayerProps) {
  const request = snapshot.current;
  if (!request) return null;
  return <Bubble key={snapshot.serial} request={request} onClose={onClose} onTutorialEnd={onTutorialEnd} />;
}

const SWIPE_PX = 40;

function findTarget(target: string | undefined): HTMLElement | null {
  if (!target) return null;
  return document.querySelector<HTMLElement>(`[data-tour=${JSON.stringify(target)}]`);
}

const toRect = (r: DOMRect): Rect => ({ left: r.left, top: r.top, width: r.width, height: r.height });

function Bubble({ request, onClose, onTutorialEnd }: Omit<MascotLayerProps, 'snapshot'> & { request: MascotRequest }) {
  const t = useT();
  const titleId = useId();
  const bubbleRef = useRef<HTMLDivElement>(null);
  const swipeStart = useRef<number | null>(null);

  const isTutorial = request.kind === 'tutorial';
  const steps: MascotStep[] = request.kind === 'tutorial' ? request.steps : [request.step];
  const [stepIdx, setStepIdx] = useState(0);
  const [pageIdx, setPageIdx] = useState(0);
  const [disableAll, setDisableAll] = useState(false);
  const [place, setPlace] = useState<{ left: number; top: number } | null>(null);
  const [ring, setRing] = useState<Rect | null>(null);
  const [hasTarget, setHasTarget] = useState(false);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  const step = steps[stepIdx] as MascotStep;
  const { ctx } = request;
  const pages = useMemo(
    () => paginateMascotText(step, { locale: ctx.locale, maxChars: ctx.maxChars, minLastPage: ctx.minLastPage }),
    [step, ctx.locale, ctx.maxChars, ctx.minLastPage],
  );
  const lastPage = pageIdx >= pages.length - 1;
  const lastStep = stepIdx >= steps.length - 1;
  const atEnd = lastPage && lastStep;

  const character = ctx.characters[step.character];
  const src = character ? `${import.meta.env.BASE_URL}assets/mascot/${character.assetPrefix}-${step.pose}.png` : null;

  // Preload every pose the current tutorial will show (missing files just fail silently).
  useEffect(() => {
    for (const st of steps) {
      const c = ctx.characters[st.character];
      if (!c) continue;
      const img = new Image();
      img.decoding = 'async';
      img.src = `${import.meta.env.BASE_URL}assets/mascot/${c.assetPrefix}-${st.pose}.png`;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [request]);

  /* ------------------------------- positioning ------------------------------ */
  const measure = useCallback(() => {
    const bubble = bubbleRef.current;
    if (!bubble) return;
    const el = findTarget(step.target);
    let rect: Rect | null = null;
    if (el) {
      let r = toRect(el.getBoundingClientRect());
      const container = el.closest<HTMLElement>('.scroll');
      if (container) {
        const delta = scrollDeltaIntoView(r, toRect(container.getBoundingClientRect()));
        if (delta) {
          container.scrollTop += delta;
          r = toRect(el.getBoundingClientRect());
        }
      }
      rect = r;
    }
    const size = bubble.getBoundingClientRect();
    const placement = step.placement ?? (rect ? 'bottom' : isTutorial ? 'center' : 'dock');
    setHasTarget(rect !== null);
    setRing(rect ? ringRect(rect) : null);
    setPlace(
      placeBubble(rect, { width: size.width, height: size.height }, { width: window.innerWidth, height: window.innerHeight }, rect ? placement : isTutorial ? 'center' : 'dock'),
    );
  }, [step, isTutorial]);

  useLayoutEffect(() => {
    measure();
  }, [measure, pageIdx, stepIdx]);

  useEffect(() => {
    window.addEventListener('resize', measure);
    document.addEventListener('scroll', measure, true);
    const bubble = bubbleRef.current;
    const ro = typeof ResizeObserver === 'undefined' || !bubble ? null : new ResizeObserver(measure);
    if (bubble) ro?.observe(bubble);
    return () => {
      window.removeEventListener('resize', measure);
      document.removeEventListener('scroll', measure, true);
      ro?.disconnect();
    };
  }, [measure]);

  /* --------------------------------- focus --------------------------------- */
  useEffect(() => {
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    bubbleRef.current?.focus({ preventScroll: true });
    return () => previous?.focus({ preventScroll: true });
  }, []);

  /* -------------------------------- navigation -------------------------------- */
  const end = useCallback(
    (outcome: TutorialOutcome) => {
      if (request.kind === 'tutorial') onTutorialEnd(request.id, outcome, disableAll);
      else onClose();
    },
    [request, onTutorialEnd, onClose, disableAll],
  );

  const goNext = useCallback(() => {
    if (!lastPage) setPageIdx(p => p + 1);
    else if (!lastStep) {
      setStepIdx(i => i + 1);
      setPageIdx(0);
    } else end('completed');
  }, [lastPage, lastStep, end]);

  const goPrev = useCallback(() => {
    if (pageIdx > 0) setPageIdx(p => p - 1);
    else if (stepIdx > 0) {
      const prev = steps[stepIdx - 1] as MascotStep;
      const prevPages = paginateMascotText(prev, { locale: ctx.locale, maxChars: ctx.maxChars, minLastPage: ctx.minLastPage });
      setStepIdx(i => i - 1);
      setPageIdx(prevPages.length - 1);
    }
  }, [pageIdx, stepIdx, steps, ctx.locale, ctx.maxChars, ctx.minLastPage]);

  const canPrev = pageIdx > 0 || stepIdx > 0;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        end(isTutorial ? 'skipped' : 'completed');
      } else if (e.key === 'ArrowRight' && !atEnd) {
        e.preventDefault();
        goNext();
      } else if (e.key === 'ArrowLeft' && canPrev) {
        e.preventDefault();
        goPrev();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [end, isTutorial, atEnd, canPrev, goNext, goPrev]);

  const onPointerDown = (e: PointerEvent) => {
    swipeStart.current = e.clientX;
  };
  const onPointerUp = (e: PointerEvent) => {
    const from = swipeStart.current;
    swipeStart.current = null;
    if (from === null) return;
    const dx = e.clientX - from;
    if (dx <= -SWIPE_PX && !atEnd) goNext();
    else if (dx >= SWIPE_PX && canPrev) goPrev();
  };

  const emoji = step.character === 'dog' ? '🐶' : step.character === 'fox' ? '🦊' : '💬';
  const showImage = src !== null && failedSrc !== src;
  const subtitle = request.kind === 'explain' ? request.title : undefined;

  return (
    <div className={s.layer} data-mascot-layer>
      {isTutorial && <div className={s.shield} />}
      {isTutorial && !hasTarget && <div className={s.dim} />}
      {ring && (
        <div className={s.ring} style={{ left: ring.left, top: ring.top, width: ring.width, height: ring.height }} aria-hidden="true" />
      )}
      <div
        ref={bubbleRef}
        className={cx(s.bubble)}
        role="dialog"
        aria-modal={isTutorial || undefined}
        aria-labelledby={titleId}
        tabIndex={-1}
        style={{ left: place?.left ?? 0, top: place?.top ?? 0, opacity: place ? 1 : 0 }}
      >
        <div className={s.character} aria-hidden="true">
          {showImage ? (
            <img key={src} src={src} alt="" decoding="async" onError={() => setFailedSrc(src)} draggable={false} />
          ) : (
            <span key={step.pose} className={s.fallback}>
              {emoji}
            </span>
          )}
        </div>
        <GlassPanel padding="none" className={s.panel}>
          <h2 id={titleId} className={s.name}>
            {character?.name ?? ''}
          </h2>
          {subtitle && <p className={s.subtitle}>{subtitle}</p>}
          <p className={s.text} aria-live="polite" onPointerDown={onPointerDown} onPointerUp={onPointerUp}>
            {pages[pageIdx]}
          </p>
          {pages.length > 1 && (
            <div className={s.pager}>
              <IconButton label={t('common.previous')} variant="ghost" size="s" disabled={!canPrev} onClick={goPrev}>
                <ArrowLeftIcon size={16} />
              </IconButton>
              {pages.map((_, i) => (
                <button
                  key={i}
                  type="button"
                  className={cx(s.dot, i === pageIdx && s.dotActive)}
                  aria-label={t('mascot.page', { page: i + 1, total: pages.length })}
                  aria-current={i === pageIdx || undefined}
                  onClick={() => setPageIdx(i)}
                />
              ))}
              <IconButton label={t('common.next')} variant="ghost" size="s" disabled={lastPage} onClick={() => setPageIdx(p => p + 1)}>
                <ArrowRightIcon size={16} />
              </IconButton>
            </div>
          )}
          <div className={s.foot}>
            {isTutorial && lastStep && (
              <label className={s.check}>
                <input type="checkbox" checked={disableAll} onChange={e => setDisableAll(e.target.checked)} />
                {t('common.skipAllTutorials')}
              </label>
            )}
            <div className={s.actions}>
              {isTutorial && (
                <Button variant="ghost" size="s" onClick={() => end('skipped')} data-tour="mascot-skip">
                  {t('common.skipTutorial')}
                </Button>
              )}
              <Button variant="primary" size="s" onClick={goNext} data-tour="mascot-next">
                {!atEnd ? t('common.next') : isTutorial ? t('mascot.start') : t('common.close')}
              </Button>
            </div>
          </div>
        </GlassPanel>
      </div>
    </div>
  );
}
