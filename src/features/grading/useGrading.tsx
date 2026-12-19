import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { loadAppConfig } from '../../data/loader';
import type { AppConfig } from '../../data/types';
import { GlassPanel } from '../../design/GlassPanel';
import { Spinner } from '../../design/Spinner';
import {
  callGemini,
  friendlyErrorKey,
  GeminiError,
  orderModels,
  type Evaluation,
  type GeminiRequestBody,
} from '../../engine/gemini';
import { useT } from '../../i18n/context';
import { useMascot } from '../../mascot/context';
import { secretsRepo } from '../../storage/secretsRepo';
import { settingsRepo } from '../../storage/settingsRepo';
import { GradingDialog } from './GradingDialog';
import s from './grading.module.css';

export type GradingKind = 'exercises' | 'speaking' | 'writing';

export interface GradingRequest<R> {
  kind: GradingKind;
  /** Builds the Gemini request body for the configured temperature. */
  buildRequest: (temperature: number) => GeminiRequestBody;
  /** Turns the raw AI JSON into a score. A throw is reported as a `parse` error. */
  evaluate: (raw: R) => Evaluation;
  /** Called when the learner chooses "compare with the model answer only", before `submit` resolves. */
  onModelOnly?: () => void | Promise<void>;
}

/** What the lesson records in the attempt (`grading.method`, `grading.model`, raw AI JSON) and renders. */
export type GradingOutcome<R> =
  | { method: 'ai'; model: string; raw: R; evaluation: Evaluation }
  | { method: 'model-only' };

type Choice = { type: 'ai'; key: string } | { type: 'compare' } | { type: 'cancel' };

interface DialogState {
  id: number;
  initialKey: string;
  error: string | null;
  config: AppConfig;
  resolve: (c: Choice) => void;
}

export interface UseGrading {
  /**
   * Runs the whole submit flow. Resolves with the outcome, or `null` when the learner closed the dialog
   * (nothing is recorded in that case). Never rejects for AI failures: they reopen the dialog instead.
   */
  submit: <R>(request: GradingRequest<R>) => Promise<GradingOutcome<R> | null>;
  /** True while the full-screen "AI is grading" overlay is shown. */
  busy: boolean;
  /** Render this once in the lesson page: it holds the key dialog and the overlay. */
  host: ReactNode;
}

export function useGrading(): UseGrading {
  const t = useT();
  const { say } = useMascot();
  const [dialog, setDialog] = useState<DialogState | null>(null);
  const [busy, setBusy] = useState(false);
  const running = useRef(false);
  const dialogRef = useRef<DialogState | null>(null);
  const nextId = useRef(1);

  // Unmounting while the dialog is open cancels the pending submit instead of leaving it hanging.
  useEffect(
    () => () => {
      dialogRef.current?.resolve({ type: 'cancel' });
    },
    [],
  );

  const ask = useCallback(
    (config: AppConfig, initialKey: string, error: string | null) =>
      new Promise<Choice>(resolve => {
        const state: DialogState = {
          id: nextId.current++,
          initialKey,
          error,
          config,
          resolve: c => {
            dialogRef.current = null;
            setDialog(null);
            resolve(c);
          },
        };
        dialogRef.current = state;
        setDialog(state);
      }),
    [],
  );

  const submit = useCallback(
    async <R,>(req: GradingRequest<R>): Promise<GradingOutcome<R> | null> => {
      if (running.current) return null; // a second click while grading is ignored
      running.current = true;
      try {
        const config = await loadAppConfig();
        let key = await secretsRepo.getGeminiKey();
        let error: string | null = null;

        for (;;) {
          if (!key || error !== null) {
            const choice = await ask(config, key ?? '', error);
            if (choice.type === 'cancel') return null;
            if (choice.type === 'compare') {
              await req.onModelOnly?.();
              void say('result.compareOnly');
              return { method: 'model-only' };
            }
            key = choice.key;
            await secretsRepo.setGeminiKey(key);
          }

          setBusy(true);
          try {
            const saved = (await settingsRepo.getApp()).geminiModel;
            const { model, result } = await callGemini<R>({
              apiKey: key,
              models: orderModels(saved, config.gemini.models),
              endpoint: config.gemini.endpoint,
              body: req.buildRequest(config.gemini.temperature),
              timeoutMs: config.gemini.timeoutMs,
            });
            let evaluation: Evaluation;
            try {
              evaluation = req.evaluate(result);
            } catch {
              throw new GeminiError('Unexpected result shape', { status: 200, kind: 'parse' });
            }
            setBusy(false);
            void say(evaluation.good ? 'result.good' : 'result.encourage', { score: evaluation.score, total: evaluation.total });
            return { method: 'ai', model, raw: result, evaluation };
          } catch (e) {
            setBusy(false);
            // Only the friendly text is shown or logged: raw error messages are never surfaced.
            error = t(friendlyErrorKey(e instanceof GeminiError ? e.kind : 'other'));
            await say('ai.error', { error });
          }
        }
      } finally {
        setBusy(false);
        running.current = false;
      }
    },
    [ask, say, t],
  );

  const host = (
    <>
      {dialog && (
        <GradingDialog
          key={dialog.id}
          initialKey={dialog.initialKey}
          error={dialog.error}
          guideUrl={dialog.config.gemini.apiKeyGuideUrl}
          createUrl={dialog.config.gemini.apiKeyCreateUrl}
          onCheck={apiKey => dialog.resolve({ type: 'ai', key: apiKey })}
          onCompareOnly={() => dialog.resolve({ type: 'compare' })}
          onClose={() => dialog.resolve({ type: 'cancel' })}
        />
      )}
      {busy && (
        <div className={s.overlay} role="status" aria-live="polite">
          <GlassPanel padding="none" className={s.overlayBox}>
            <Spinner size={28} label={t('grading.checking')} />
            <span>{t('grading.checking')}</span>
          </GlassPanel>
        </div>
      )}
    </>
  );

  return { submit, busy, host };
}
