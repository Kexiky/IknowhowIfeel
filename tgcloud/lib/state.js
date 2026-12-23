import { db } from 'sdk';
import { eq } from 'sdk/db';
import { workbookStates } from '../schema.js';

export function getDefaultState() {
  return {
    version: 1,
    completedChapters: [],
    lastVisitedChapterId: 'intro',
    lastActiveView: 'dashboard',
    readingPositions: {},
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

function normalizeReadingPositions(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out = {};
  for (const [key, val] of Object.entries(raw)) {
    if (!key || typeof key !== 'string' || !val || typeof val !== 'object') continue;
    const blockIndex = Math.max(0, Math.floor(Number(val.blockIndex) || 0));
    const offsetRaw = Number(val.offsetRatio);
    const offsetRatio = Number.isFinite(offsetRaw) ? Math.max(0, Math.min(1, offsetRaw)) : 0;
    const progressRaw = Number(val.progress);
    const progress = Number.isFinite(progressRaw) ? Math.max(0, Math.min(100, Math.round(progressRaw))) : 0;
    const updatedAt = typeof val.updatedAt === 'string' ? val.updatedAt : '';
    if (!updatedAt) continue;
    out[key] = { blockIndex, offsetRatio, progress, updatedAt };
  }
  return out;
}

export function normalizeState(raw) {
  const def = getDefaultState();
  if (!raw || typeof raw !== 'object') return def;
  return {
    version: 1,
    completedChapters: Array.isArray(raw.completedChapters) ? raw.completedChapters : [],
    lastVisitedChapterId: typeof raw.lastVisitedChapterId === 'string' ? raw.lastVisitedChapterId : 'intro',
    lastActiveView: raw.lastActiveView === 'chapter' ? 'chapter' : 'dashboard',
    readingPositions: normalizeReadingPositions(raw.readingPositions),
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
