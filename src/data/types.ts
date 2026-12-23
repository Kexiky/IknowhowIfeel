export type YinYangAspect =
  | 'support'
  | 'soothing'
  | 'validation'
  | 'protection'
  | 'providing'
  | 'motivating';

export type YinYangSide = 'yin' | 'yang';

export interface TableBlockData {
  headers: string[];
  rows: {
    cells: string[];
    links?: ({ label: string; chapterId: string; targetId?: string } | null)[];
  }[];
  caption?: string;
}

export interface ExercisePrompt {
  id: string;
  label: string;
  hint?: string;
  placeholder?: string;
  rows?: number;
}

export type SpecialExerciseType =
  | 'scale-test'
  | 'touches'
  | 'phrases-builder'
  | 'compassionate-letter'
  | 'core-beliefs'
  | 'stress-matrix'
  | 'vow'
  | 'yin-yang-needs'
  | 'progress-stage'
  | 'daily-care'
  | 'gratitude-5-5'
  | 'appreciate-5'
  | 'remember-final'
  | 'unmet-needs';

export interface ExerciseDef {
  id: string;
  title: string;
  intro: string[];
  safetyNote?: string;
  prompts: ExercisePrompt[];
  options?: string[];
  specialType?: SpecialExerciseType;
  foodForThought?: string[];
  yinYang?: { side: YinYangSide; aspect: YinYangAspect };
}

export interface MeditationStep {
  section?: string;
  text: string;
  subItems?: string[];
}

export interface MeditationDef {
  id: string;
  title: string;
  defaultMinutes: number;
  hasBreathingPacer?: boolean;
  usesPersonalPhrases?: boolean;
  intro: string[];
  steps: MeditationStep[];
  foodForThought?: string[];
  yinYang?: { side: YinYangSide; aspect: YinYangAspect };
}

export interface InformalPracticeDef {
  id: string;
  title: string;
  intro: string[];
  steps: { section?: string; text: string; subItems?: string[] }[];
  foodForThought?: string[];
  quickAction?: {
    label: string;
    target: 'journal' | 'anchors' | 'sos-break' | 'sos-feet' | 'sos-touches' | 'vow' | 'daily-care';
  };
  yinYang?: { side: YinYangSide; aspect: YinYangAspect };
}

export type ContentBlock =
  | { type: 'heading'; text: string; level?: 2 | 3 }
  | { type: 'paragraph'; text: string }
  | { type: 'quote'; text: string; author?: string; variant?: 'epigraph' | 'highlight' | 'formula' }
  | { type: 'story'; paragraphs: string[] }
  | { type: 'list'; items: string[]; ordered?: boolean }
  | { type: 'table'; data: TableBlockData }
  | { type: 'diagram'; id: 'three-elements' }
  | { type: 'callout'; title?: string; text: string; tone?: 'info' | 'warm' | 'safety' }
  | { type: 'exercise'; data: ExerciseDef }
  | { type: 'meditation'; data: MeditationDef }
  | { type: 'informal'; data: InformalPracticeDef };

export interface Chapter {
  id: string;
  number: number | null;
  shortTitle: string;
  title: string;
  pdfPages: string;
  blocks: ContentBlock[];
}
