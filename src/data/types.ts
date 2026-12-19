/** TypeScript types mirroring the JSON Schemas in `schemas/`. */

export type Cefr = 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2';

export interface Language {
  code: string;
  name: string;
  englishName: string;
  speechLocale: string;
}

export interface Level {
  from: Cefr;
  to: Cefr;
  framework: 'CEFR';
}

export interface MCQ {
  id: string;
  question: string;
  answer: string;
  distractors: [string, string, string];
  explanation: string;
}

export type AnnotationKind = 'grammar' | 'structure' | 'discourse' | 'vocabulary' | 'pronunciation' | 'style';

export interface Annotation {
  id: string;
  kind: AnnotationKind;
  label: string;
  explanation: string;
  grammarId?: string;
  pages?: string[];
}

export interface RubricItem {
  id: string;
  criterion: string;
  aiCheck: string;
  grammarId?: string;
  weight?: number;
}

export interface VoiceHint {
  gender?: 'female' | 'male' | 'any';
  rate?: number;
  pitch?: number;
}

/* ------------------------------ app config ------------------------------ */
export interface AppConfig {
  schemaVersion: 1;
  appName: string;
  defaultLocale: string;
  supportedLocales: Array<{ code: string; name: string }>;
  catalogPath: string;
  learning: {
    maxAttemptsPerSession: number;
    goodResultRatio: number;
    objectiveGoodIfWrongLessThan: number;
    exerciseItemsPerType: number;
    listeningMaxPlays: number;
    sessionOrderTimeBudgetMs: number;
  };
  mascot: { maxCharsPerPage: number; minLastPageChars: number };
  gemini: {
    endpoint: string;
    models: string[];
    temperature: number;
    timeoutMs: number;
    apiKeyGuideUrl: string;
    apiKeyCreateUrl: string;
  };
  speech: { recommendedBrowser: string; maxRecordingSeconds: number };
}

/* -------------------------------- catalog -------------------------------- */
export interface CatalogEntry {
  id: string;
  version: string;
  status: 'preview' | 'published';
  title: string;
  subtitle: string | null;
  description: string;
  targetLanguage: Language;
  learnerLanguage: Language;
  level: Level;
  tags: string[];
  unitCount: number;
  readyUnitCount: number;
  coverImage: string | null;
  path: string;
  updatedAt: string;
}

export interface Catalog {
  schemaVersion: 1;
  generatedAt: string;
  courses: CatalogEntry[];
}

/* --------------------------------- course -------------------------------- */
export interface CourseUnitRef {
  id: string;
  number: number;
  title: string;
  titleTranslation: string | null;
  status: 'ready' | 'draft' | 'planned';
  path: string | null;
}

export interface Course {
  schemaVersion: 1;
  id: string;
  version: string;
  status: 'draft' | 'preview' | 'published';
  title: string;
  subtitle?: string | null;
  description: string;
  targetLanguage: Language;
  learnerLanguage: Language;
  level: Level;
  tags: string[];
  coverImage?: string | null;
  estimatedMinutesPerSession?: number;
  authors: Array<{ name: string; github: string | null }>;
  license: string;
  schedule: { lessonsPerUnit: 4; availableAfter: number[]; dueWithin: number[] };
  units: CourseUnitRef[];
  sessionOrderPresets: string[][];
  createdAt: string;
  updatedAt: string;
}

/* ---------------------------------- unit --------------------------------- */
export interface UnitFiles {
  vocabulary: string;
  grammar: string;
  exercises: string;
  listeningSpeaking: string;
  readingWriting: string;
}

export type UnitPart = keyof UnitFiles;

export interface Unit {
  schemaVersion: 1;
  id: string;
  courseId: string;
  number: number;
  title: string;
  titleTranslation: string | null;
  description: string;
  learningGoals: string[];
  status: 'ready' | 'draft';
  files: UnitFiles;
}

/* ------------------------------- vocabulary ------------------------------ */
export interface VocabExample {
  id: string;
  /** Contains markup: one [[w|…]] and one [[g|…]]. */
  text: string;
  translation: string;
  grammarId: string;
  role: 'flashcard' | 'exercise';
}

export interface VocabItem {
  id: string;
  term: string;
  partOfSpeech: string;
  ipa?: string | null;
  meaning: string;
  definition?: string;
  relatedForms?: string[];
  notes?: string;
  audioText?: string;
  examples: VocabExample[];
}

export interface VocabularyFile {
  schemaVersion: 1;
  unitId: string;
  items: VocabItem[];
}

/* --------------------------------- grammar -------------------------------- */
export interface GrammarItem {
  id: string;
  title: string;
  titleTranslation?: string;
  pattern: string;
  summary: string;
  explanation: string;
  examples: Array<{ text: string; translation: string }>;
  commonMistakes?: Array<{ wrong: string; right: string; note: string }>;
}

export interface GrammarFile {
  schemaVersion: 1;
  unitId: string;
  items: GrammarItem[];
}

/* -------------------------------- exercises ------------------------------- */
export type ExerciseType = 'translate-to-learner' | 'fill-vocab' | 'fill-grammar' | 'translate-to-target';

export interface ExerciseItem {
  id: string;
  type: ExerciseType;
  exampleId: string;
  vocabId: string;
  grammarId: string;
  prompt: string;
  answer: string;
  acceptedAnswers: string[];
  hint: string | null;
}

export interface ExerciseFile {
  schemaVersion: 1;
  unitId: string;
  itemsPerType: number;
  typeOrder: ExerciseType[];
  typeInstructions: Record<ExerciseType, string>;
  items: ExerciseItem[];
}

/* --------------------------- listening & speaking -------------------------- */
export interface Speaker {
  id: string;
  name: string;
  voiceHint?: VoiceHint;
}

export interface ScriptLine {
  id: string;
  speaker: string;
  text: string;
}

export interface PartnerTurn {
  id: string;
  text: string;
  modelResponse: string;
}

export type SpeakingFormat =
  | 'workplace-conversation'
  | 'informal-conversation'
  | 'short-presentation'
  | 'explanation'
  | 'storytelling';

export interface SpeakingTask {
  format: SpeakingFormat;
  prompt: string;
  tips?: string[];
  userRole?: string;
  partnerSpeakerId?: string;
  partnerTurns?: PartnerTurn[];
  modelAnswer?: string;
  rubric: RubricItem[];
}

export interface ListeningSpeaking {
  schemaVersion: 1;
  id: string;
  unitId: string;
  title: string;
  mode: 'monologue' | 'dialogue';
  speakers: Speaker[];
  script: ScriptLine[];
  annotations: Annotation[];
  dictation: { instructions: string; maxPlays: number };
  comprehension: { instructions: string; maxPlays: number; questions: MCQ[] };
  speaking: SpeakingTask;
}

/* ----------------------------- reading & writing --------------------------- */
export type WritingFormat =
  | 'article'
  | 'essay'
  | 'email'
  | 'letter'
  | 'report'
  | 'review'
  | 'story'
  | 'proposal'
  | 'blog-post'
  | 'summary';

export interface WritingTask {
  format: WritingFormat;
  prompt: string;
  requirements?: string[];
  wordCount?: { min: number; max: number };
  modelAnswer: string;
  rubric: RubricItem[];
}

export interface ReadingWriting {
  schemaVersion: 1;
  id: string;
  unitId: string;
  title: string;
  textType: string;
  passage: { title: string; paragraphs: string[]; note?: string; source?: string };
  annotations: Annotation[];
  comprehension: { instructions: string; questions: MCQ[] };
  writing: WritingTask;
}

/** Maps a unit part name to the type of the file it loads. */
export interface UnitPartMap {
  vocabulary: VocabularyFile;
  grammar: GrammarFile;
  exercises: ExerciseFile;
  listeningSpeaking: ListeningSpeaking;
  readingWriting: ReadingWriting;
}

/* ---------------------------------- mascot -------------------------------- */
export type MascotPose =
  | 'idle'
  | 'talking'
  | 'waving'
  | 'pointing'
  | 'explaining'
  | 'thinking'
  | 'happy'
  | 'celebrating'
  | 'encouraging'
  | 'surprised';

export type MascotPlacement = 'top' | 'bottom' | 'left' | 'right' | 'center';

export interface MascotStep {
  id?: string;
  character: string;
  pose: MascotPose;
  text: string;
  pages?: string[];
  target?: string;
  placement?: MascotPlacement;
}

export interface MascotScripts {
  schemaVersion: 1;
  locale: string;
  characters: Record<string, { name: string; role: string; assetPrefix: string }>;
  tutorials: Record<string, { title: string; steps: MascotStep[] }>;
  messages: Record<string, { variants: MascotStep[] }>;
}

/* --------------------------------- locale --------------------------------- */
export type LocaleStrings = Record<string, string>;
