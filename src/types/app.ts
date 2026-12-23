export interface ExerciseAttempt {
  id: string;
  chapterId: string;
  exerciseTitle: string;
  createdAt: string;
  updatedAt: string;
  answers: Record<string, string>;
  promptLabels: Record<string, string>;
  selectedOptions?: string[];
  reflection?: string;
}

export interface JournalEntry {
  id: string;
  date: string;
  title: string;
  emotions: string[];
  situation: string;
  mindfulness: string;
  commonHumanity: string;
  selfKindness: string;
}

export interface TestSubscales {
  kindness: number;
  commonHumanity: number;
  mindfulness: number;
}

export interface TestAttempt {
  id: string;
  date: string;
  rawAnswers: Record<number, number>;
  totalScore: number;
  level: string;
  subscales: TestSubscales;
}

export interface PracticeLog {
  id: string;
  date: string;
  practiceId: string;
  title: string;
  kind: 'meditation' | 'informal' | 'exercise';
  minutes: number;
  note?: string;
}

export interface CompassionateLetter {
  id: string;
  date: string;
  title: string;
  method: string;
  content: string;
}

export interface UserAnchors {
  favoriteTouches: string[];
  customTouches: string[];
  personalPhrases: string[];
  vow: string;
  compassionateLetters: CompassionateLetter[];
  dailyMindfulActivity: string;
}

export interface UserSettings {
  theme: 'light' | 'dark';
  fontSize: 'sm' | 'md' | 'lg';
  dailyGoalMinutes: number;
  soundEnabled: boolean;
}

export interface ReadingPosition {
  blockIndex: number;
  offsetRatio: number;
  progress: number;
  updatedAt: string;
}

export interface UserState {
  version: number;
  completedChapters: string[];
  lastVisitedChapterId: string;
  lastActiveView: 'dashboard' | 'chapter';
  readingPositions: Record<string, ReadingPosition>;
  exercises: Record<string, ExerciseAttempt[]>;
  journal: JournalEntry[];
  testAttempts: TestAttempt[];
  practiceLogs: PracticeLog[];
  anchors: UserAnchors;
  settings: UserSettings;
  updatedAt: string | null;
}

export type AppView =
  | { kind: 'dashboard' }
  | { kind: 'chapter'; chapterId: string; targetId?: string }
  | { kind: 'journal' }
  | { kind: 'test' }
  | { kind: 'practices' }
  | { kind: 'anchors' }
  | { kind: 'admin' };

export type SosTab = 'break' | 'touches' | 'backdraft' | 'feet' | 'phrases';
