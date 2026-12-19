import type { MascotPlacement, MascotPose, MascotScripts, MascotStep } from '../data/types';

/** Everything the bubble needs, resolved up front so the layer never loads data itself. */
export interface MascotContext {
  characters: MascotScripts['characters'];
  locale: string;
  maxChars: number;
  minLastPage: number;
}

export type TutorialOutcome = 'completed' | 'skipped';

export type MascotRequest = { ctx: MascotContext } & (
  | { kind: 'tutorial'; id: string; title: string; steps: MascotStep[] }
  | { kind: 'say'; step: MascotStep }
  | { kind: 'explain'; step: MascotStep; title?: string }
);

export interface ExplainInput {
  character?: string;
  pose?: MascotPose;
  text: string;
  pages?: string[];
  title?: string;
  placement?: MascotPlacement;
}

export interface MascotApi {
  /** Runs `tutorials[id]` once (unless completed/skipped before or tutorials are disabled). Resolves when closed. */
  startTutorial: (id: string, options?: { force?: boolean }) => Promise<void>;
  /** Shows a random variant of `messages[key]`. Resolves when the learner closes the bubble. */
  say: (messageKey: string, params?: Record<string, string | number>) => Promise<void>;
  /** Shows an explanation (annotation). Replaces any explanation that is currently open. */
  explain: (input: ExplainInput) => Promise<void>;
}
