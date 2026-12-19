import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { GlassPanel } from '../../design/GlassPanel';
import { LockIcon, PlayIcon } from '../../design/icons';
import { Tooltip } from '../../design/Tooltip';
import { cx } from '../../design/cx';
import { useT } from '../../i18n/context';
import { useMascot } from '../../mascot/context';
import type { TtsTrack } from '../../speech/tts-player';
import s from './audiobar.module.css';

export interface AudioBarProps {
  track: TtsTrack | null;
  loading?: boolean;
  /** TTS or voices missing: the bar says so (mascot) and the parent shows the transcript instead. */
  unsupported?: boolean;
  singleVoice?: boolean;
  /**
   * Locked mode (all three given): Play consumes a play immediately, cannot be paused, and the seek bar is
   * display-only. The caller persists the count in the draft inside `onPlayConsumed` (call `draftRepo.flush()` there).
   */
  maxPlays?: number;
  playsUsed?: number;
  onPlayConsumed?: () => void;
  /** Fired once when playback reaches the end. */
  onEnded?: () => void;
}

export const formatTime = (seconds: number): string => {
  const total = Math.max(0, Math.round(seconds));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
};

export function AudioBar({ track, loading = false, unsupported = false, singleVoice = false, maxPlays, playsUsed = 0, onPlayConsumed, onEnded }: AudioBarProps) {
  const t = useT();
  const { say } = useMascot();
  const [ratio, setRatio] = useState(0);
  const [playing, setPlaying] = useState(false);
  const seekRef = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);
  const endedRef = useRef(onEnded);
  endedRef.current = onEnded;

  const locked = maxPlays !== undefined;
  const left = locked ? Math.max(0, maxPlays - playsUsed) : null;
  const exhausted = left === 0;
  const total = track?.estimatedSeconds ?? 0;

  useEffect(() => {
    if (unsupported) void say('tts.unsupported');
  }, [unsupported, say]);

  useEffect(() => {
    if (!track) return;
    track.onProgress = setRatio;
    track.onEnd = () => {
      setPlaying(false);
      setRatio(1);
      endedRef.current?.();
    };
    track.onError = () => setPlaying(false);
    const halt = () => track.stop();
    window.addEventListener('pagehide', halt);
    return () => {
      window.removeEventListener('pagehide', halt);
      track.dispose(); // cancels speech on unmount / route change
      setPlaying(false);
    };
  }, [track]);

  const onPlay = () => {
    if (!track || playing) return;
    if (locked) {
      if (exhausted) return;
      onPlayConsumed?.();
    }
    setRatio(0);
    setPlaying(true);
    track.play(0);
  };

  const onStop = () => {
    if (locked || !track) return;
    track.stop();
    setPlaying(false);
    setRatio(0);
  };

  /* ---- seek bar (unlocked mode only) ---- */
  const seekTo = (clientX: number) => {
    const el = seekRef.current;
    if (!el || !track) return;
    const rect = el.getBoundingClientRect();
    const r = rect.width > 0 ? Math.min(1, Math.max(0, (clientX - rect.left) / rect.width)) : 0;
    setRatio(r);
    setPlaying(true);
    track.seekToRatio(r);
  };
  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (locked) return;
    dragging.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    seekTo(e.clientX);
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!locked && dragging.current) seekTo(e.clientX);
  };
  const onPointerUp = () => {
    dragging.current = false;
  };
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (locked) return;
    const step = e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 0.05 : e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -0.05 : 0;
    const next = e.key === 'Home' ? 0 : e.key === 'End' ? 0.999 : step !== 0 ? Math.min(1, Math.max(0, ratio + step)) : null;
    if (next === null) return;
    e.preventDefault();
    setRatio(next);
    setPlaying(true);
    track?.seekToRatio(next);
  };

  const disabledPlay = !track || loading || unsupported || playing || exhausted;
  const showStop = !locked && playing;
  const label = exhausted ? t('listening.noPlaysLeft') : showStop ? t('listening.stop') : t('listening.play');

  return (
    <GlassPanel className={s.bar} padding="none" role="group" aria-label={t('listening.audio')}>
      {showStop ? (
        <button type="button" className={cx(s.btn, s.primary)} onClick={onStop} aria-label={label} data-tour="l3-play">
          <span className={s.stopGlyph} aria-hidden="true" />
        </button>
      ) : (
        <button
          type="button"
          className={cx(s.btn, s.primary, exhausted && s.lockedBtn)}
          onClick={onPlay}
          disabled={disabledPlay}
          aria-label={label}
          title={label}
          data-tour="l3-play"
        >
          {exhausted ? <LockIcon size={18} /> : <PlayIcon size={18} />}
        </button>
      )}

      <div
        ref={seekRef}
        className={cx(s.seek, locked && s.seekLocked)}
        role="slider"
        aria-label={t('listening.seek')}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(ratio * 100)}
        aria-valuetext={`${formatTime(ratio * total)} / ${formatTime(total)}`}
        aria-disabled={locked || undefined}
        tabIndex={locked ? -1 : 0}
        data-tour="l3-seeker"
        onPointerDown={locked ? undefined : onPointerDown}
        onPointerMove={locked ? undefined : onPointerMove}
        onPointerUp={locked ? undefined : onPointerUp}
        onPointerCancel={locked ? undefined : onPointerUp}
        onKeyDown={locked ? undefined : onKeyDown}
      >
        <div className={s.fill} style={{ width: `${ratio * 100}%` }} />
      </div>

      <span className={s.time} aria-hidden="true">
        {formatTime(ratio * total)} / {formatTime(total)}
      </span>

      {singleVoice && (
        <Tooltip text={t('listening.singleVoiceWarning')}>
          <button type="button" className={s.info} aria-label={t('listening.singleVoiceWarning')}>
            ⓘ
          </button>
        </Tooltip>
      )}

      <span className={cx(s.badge, exhausted && s.badgeEmpty)} aria-live="polite">
        {left === null ? t('listening.unlocked') : exhausted ? t('listening.noPlaysLeft') : t('listening.playsLeft', { count: left })}
      </span>
    </GlassPanel>
  );
}
