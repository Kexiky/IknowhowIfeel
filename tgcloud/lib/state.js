import { db } from 'sdk';
import { eq } from 'sdk/db';
import { workbookStates } from '../schema.js';

export function getDefaultState() {
  return {
    version: 1,
    completedChapters: [],
    lastVisitedChapterId: 'intro',
    exercises: {},
    journal: [],
    testAttempts: [],
    practiceLogs: [],
    anchors: {
      favoriteTouches: [],
      customTouches: [],
      personalPhrases: [],
      vow: '',
      compassionateLetters: [],
      dailyMindfulActivity: '',
    },
    settings: {
      theme: 'light',
      fontSize: 'md',
      dailyGoalMinutes: 30,
      soundEnabled: true,
    },
    updatedAt: null,
  };
}

export function normalizeState(raw) {
  const def = getDefaultState();
  if (!raw || typeof raw !== 'object') return def;
  return {
    version: 1,
    completedChapters: Array.isArray(raw.completedChapters) ? raw.completedChapters : [],
    lastVisitedChapterId: typeof raw.lastVisitedChapterId === 'string' ? raw.lastVisitedChapterId : 'intro',
    exercises: raw.exercises && typeof raw.exercises === 'object' ? raw.exercises : {},
    journal: Array.isArray(raw.journal) ? raw.journal : [],
    testAttempts: Array.isArray(raw.testAttempts) ? raw.testAttempts : [],
    practiceLogs: Array.isArray(raw.practiceLogs) ? raw.practiceLogs : [],
    anchors: {
      favoriteTouches: Array.isArray(raw.anchors?.favoriteTouches) ? raw.anchors.favoriteTouches : [],
      customTouches: Array.isArray(raw.anchors?.customTouches) ? raw.anchors.customTouches : [],
      personalPhrases: Array.isArray(raw.anchors?.personalPhrases) ? raw.anchors.personalPhrases : [],
      vow: typeof raw.anchors?.vow === 'string' ? raw.anchors.vow : '',
      compassionateLetters: Array.isArray(raw.anchors?.compassionateLetters) ? raw.anchors.compassionateLetters : [],
      dailyMindfulActivity: typeof raw.anchors?.dailyMindfulActivity === 'string' ? raw.anchors.dailyMindfulActivity : '',
    },
    settings: {
      theme: raw.settings?.theme === 'dark' ? 'dark' : 'light',
      fontSize: ['sm', 'md', 'lg'].includes(raw.settings?.fontSize) ? raw.settings.fontSize : 'md',
      dailyGoalMinutes:
        typeof raw.settings?.dailyGoalMinutes === 'number' && raw.settings.dailyGoalMinutes > 0
          ? raw.settings.dailyGoalMinutes
          : 30,
      soundEnabled: typeof raw.settings?.soundEnabled === 'boolean' ? raw.settings.soundEnabled : true,
    },
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : null,
  };
}

export async function loadUserState(userId) {
  const id = Number(userId);
  const row = await db.select().from(workbookStates).where(eq(workbookStates.userId, id)).get();
  return normalizeState(row?.state);
}

export async function saveUserState(userId, incoming) {
  const id = Number(userId);
  const normalized = normalizeState(incoming);
  normalized.updatedAt = new Date().toISOString();

  await db
    .insert(workbookStates)
    .values({
      userId: id,
      state: normalized,
      updatedAt: normalized.updatedAt,
    })
    .onConflictDoUpdate({
      target: workbookStates.userId,
      set: {
        state: normalized,
        updatedAt: normalized.updatedAt,
      },
    })
    .run();

  return normalized;
}
