import { useCallback, useMemo, useRef, useSyncExternalStore, type ReactNode } from 'react';
import { loadAppConfig, loadMascot } from '../data/loader';
import type { MascotScripts, MascotStep } from '../data/types';
import { useI18n } from '../i18n/context';
import { interpolate } from '../i18n/translate';
import { settingsRepo } from '../storage/settingsRepo';
import { tutorialRepo } from '../storage/tutorialRepo';
import { MascotContext } from './context';
import { MascotLayer } from './MascotLayer';
import { shouldRunTutorial } from './layout';
import { MascotQueue } from './queue';
import type { ExplainInput, MascotApi, MascotContext as Ctx, MascotRequest, TutorialOutcome } from './types';

interface Loaded {
  scripts: MascotScripts;
  ctx: Ctx;
}

/** Picks a random item; exported for tests. */
export function pickVariant<T>(variants: ReadonlyArray<T>, rng: () => number = Math.random): T | undefined {
  return variants[Math.floor(rng() * variants.length)];
}

/** Replaces `{placeholders}` in the text and in every page of a step. */
export function fillStep(step: MascotStep, params?: Record<string, string | number>): MascotStep {
  return {
    ...step,
    text: interpolate(step.text, params),
    ...(step.pages ? { pages: step.pages.map(p => interpolate(p, params)) } : {}),
  };
}

/**
 * One mascot layer for the whole app: tutorials, reactions (`say`) and explanations (`explain`) from
 * `mascot/<locale>.json`. Requests are shown one at a time in FIFO order; `explain` replaces an open explanation.
 */
export function MascotProvider({ children }: { children: ReactNode }) {
  const { locale } = useI18n();
  const queue = useRef(new MascotQueue<MascotRequest>()).current;
  const snapshot = useSyncExternalStore(queue.subscribe, queue.getSnapshot);
  const loaded = useRef<{ locale: string; promise: Promise<Loaded> } | null>(null);
  const inflight = useRef(new Map<string, Promise<void>>());

  const load = useCallback((): Promise<Loaded> => {
    if (loaded.current?.locale !== locale) {
      const promise = Promise.all([loadMascot(locale), loadAppConfig()]).then(([scripts, config]) => ({
        scripts,
        ctx: {
          characters: scripts.characters,
          locale,
          maxChars: config.mascot.maxCharsPerPage,
          minLastPage: config.mascot.minLastPageChars,
        },
      }));
      loaded.current = { locale, promise };
      promise.catch(() => {
        if (loaded.current?.promise === promise) loaded.current = null; // allow a retry later
      });
    }
    return (loaded.current as { promise: Promise<Loaded> }).promise;
  }, [locale]);

  /** Runs `job` unless one with the same key is already pending (e.g. React StrictMode double effects). */
  const once = useCallback((key: string, job: () => Promise<void>): Promise<void> => {
    const map = inflight.current;
    const existing = map.get(key);
    if (existing) return existing;
    const p = job()
      .catch((e: unknown) => console.error('Mascot request failed', e))
      .finally(() => map.delete(key));
    map.set(key, p);
    return p;
  }, []);

  const api = useMemo<MascotApi>(
    () => ({
      startTutorial: (id, options) =>
        once(`tutorial:${id}`, async () => {
          const [{ scripts, ctx }, record, settings] = await Promise.all([load(), tutorialRepo.get(id), settingsRepo.getApp()]);
          const tutorial = scripts.tutorials[id];
          if (!tutorial) {
            console.warn(`Unknown tutorial "${id}"`);
            return;
          }
          if (!shouldRunTutorial(record, settings.tutorialsDisabled, options?.force ?? false)) return;
          await queue.enqueue({ kind: 'tutorial', id, title: tutorial.title, steps: tutorial.steps, ctx });
        }),

      say: (messageKey, params) =>
        once(`say:${messageKey}:${JSON.stringify(params ?? {})}`, async () => {
          const { scripts, ctx } = await load();
          const variant = pickVariant(scripts.messages[messageKey]?.variants ?? []);
          if (!variant) {
            console.warn(`Unknown mascot message "${messageKey}"`);
            return;
          }
          await queue.enqueue({ kind: 'say', step: fillStep(variant, params), ctx });
        }),

      explain: async (input: ExplainInput) => {
        try {
          const { ctx } = await load();
          const step: MascotStep = {
            character: input.character ?? 'fox',
            pose: input.pose ?? 'explaining',
            text: input.text,
            ...(input.pages ? { pages: input.pages } : {}),
            ...(input.placement ? { placement: input.placement } : {}),
          };
          await queue.enqueueReplacing({ kind: 'explain', step, title: input.title, ctx }, 'explain');
        } catch (e) {
          console.error('Mascot request failed', e);
        }
      },
    }),
    [load, once, queue],
  );

  const onClose = useCallback(() => queue.close(), [queue]);
  const onTutorialEnd = useCallback(
    (id: string, outcome: TutorialOutcome, disableAll: boolean) => {
      // Close first so the learner is never blocked by a slow or failing write.
      queue.close();
      void (async () => {
        try {
          await tutorialRepo.mark(id, outcome);
          if (disableAll) await settingsRepo.updateApp({ tutorialsDisabled: true });
        } catch (e) {
          console.error('Could not save tutorial status', e);
        }
      })();
    },
    [queue],
  );

  return (
    <MascotContext.Provider value={api}>
      {children}
      <MascotLayer snapshot={snapshot} onClose={onClose} onTutorialEnd={onTutorialEnd} />
    </MascotContext.Provider>
  );
}
