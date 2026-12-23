export const TOTAL_CHAPTERS = 26;
export const MAX_STATE_BYTES = 3 * 1024 * 1024;

const CHAPTER_KEY_RE = /^[a-z0-9_-]{1,32}$/i;

export function sanitizeChapterKey(raw) {
  const clean = String(raw ?? '').trim();
  return CHAPTER_KEY_RE.test(clean) ? clean : 'other';
}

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

export function normalizeReadingPositions(raw) {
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

function isPlainObject(v) {
  return Boolean(v) && typeof v === 'object' && !Array.isArray(v);
}

function filterStrings(arr) {
  return Array.isArray(arr) ? arr.filter((s) => typeof s === 'string') : [];
}

function filterObjects(arr) {
  return Array.isArray(arr) ? arr.filter((x) => isPlainObject(x)) : [];
}

function normalizeExercises(raw) {
  if (!isPlainObject(raw)) return {};
  const out = {};
  for (const [exerciseId, attempts] of Object.entries(raw)) {
    if (!exerciseId || typeof exerciseId !== 'string' || !Array.isArray(attempts)) continue;
    const validAttempts = attempts.filter((x) => isPlainObject(x));
    if (validAttempts.length > 0) {
      out[exerciseId] = validAttempts;
    }
  }
  return out;
}

export function normalizeState(raw) {
  const def = getDefaultState();
  if (!isPlainObject(raw)) return def;
  return {
    version: 1,
    completedChapters: Array.isArray(raw.completedChapters)
      ? raw.completedChapters.filter((s) => typeof s === 'string' && s.trim().length > 0)
      : [],
    lastVisitedChapterId: typeof raw.lastVisitedChapterId === 'string' ? raw.lastVisitedChapterId : 'intro',
    lastActiveView: raw.lastActiveView === 'chapter' ? 'chapter' : 'dashboard',
    readingPositions: normalizeReadingPositions(raw.readingPositions),
    exercises: normalizeExercises(raw.exercises),
    journal: filterObjects(raw.journal),
    testAttempts: filterObjects(raw.testAttempts),
    practiceLogs: filterObjects(raw.practiceLogs),
    anchors: {
      favoriteTouches: filterStrings(raw.anchors?.favoriteTouches),
      customTouches: filterStrings(raw.anchors?.customTouches),
      personalPhrases: filterStrings(raw.anchors?.personalPhrases),
      vow: typeof raw.anchors?.vow === 'string' ? raw.anchors.vow : '',
      compassionateLetters: filterObjects(raw.anchors?.compassionateLetters),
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
