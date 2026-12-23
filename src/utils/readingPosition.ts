import type { ReadingPosition } from '../types/app';

const STORAGE_KEY = 'msc_reading_v1';

export interface LocalReadingStore {
  lastActiveView: 'dashboard' | 'chapter';
  lastChapterId: string;
  lastViewUpdatedAt: string;
  positions: Record<string, ReadingPosition>;
}

function defaultStore(): LocalReadingStore {
  return {
    lastActiveView: 'dashboard',
    lastChapterId: 'intro',
    lastViewUpdatedAt: '',
    positions: {},
  };
}

function sanitizePosition(raw: unknown): ReadingPosition | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const updatedAt = typeof r.updatedAt === 'string' ? r.updatedAt : '';
  if (!updatedAt) return null;
  const blockIndex = Math.max(0, Math.floor(Number(r.blockIndex) || 0));
  const offsetRaw = Number(r.offsetRatio);
  const offsetRatio = Number.isFinite(offsetRaw) ? Math.max(0, Math.min(1, offsetRaw)) : 0;
  const progressRaw = Number(r.progress);
  const progress = Number.isFinite(progressRaw) ? Math.max(0, Math.min(100, Math.round(progressRaw))) : 0;
  return { blockIndex, offsetRatio, progress, updatedAt };
}

export function getLocalReadingStore(): LocalReadingStore {
  if (typeof window === 'undefined') return defaultStore();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultStore();
    const parsed = JSON.parse(raw) as Partial<LocalReadingStore>;
    const positions: Record<string, ReadingPosition> = {};
    if (parsed.positions && typeof parsed.positions === 'object') {
      for (const [k, v] of Object.entries(parsed.positions)) {
        const clean = sanitizePosition(v);
        if (clean) positions[k] = clean;
      }
    }
    return {
      lastActiveView: parsed.lastActiveView === 'chapter' ? 'chapter' : 'dashboard',
      lastChapterId: typeof parsed.lastChapterId === 'string' ? parsed.lastChapterId : 'intro',
      lastViewUpdatedAt: typeof parsed.lastViewUpdatedAt === 'string' ? parsed.lastViewUpdatedAt : '',
      positions,
    };
  } catch {
    return defaultStore();
  }
}

function writeStore(store: LocalReadingStore): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch {
    // ignore storage quota/privacy errors
  }
}

export function getLocalReadingPosition(chapterId: string): ReadingPosition | null {
  const store = getLocalReadingStore();
  return store.positions[chapterId] || null;
}

export function saveLocalReadingPosition(chapterId: string, pos: ReadingPosition): void {
  const clean = sanitizePosition(pos);
  if (!clean) return;
  const store = getLocalReadingStore();
  store.positions[chapterId] = clean;
  writeStore(store);
}

export function saveLocalActiveView(view: 'dashboard' | 'chapter', chapterId?: string): void {
  const store = getLocalReadingStore();
  store.lastActiveView = view;
  if (chapterId) {
    store.lastChapterId = chapterId;
  }
  store.lastViewUpdatedAt = new Date().toISOString();
  writeStore(store);
}

export function saveLocalReadingPositionsBulk(positions: Record<string, ReadingPosition>): void {
  const store = getLocalReadingStore();
  store.positions = { ...positions };
  writeStore(store);
}

export function pickNewerPosition(
  a?: ReadingPosition | null,
  b?: ReadingPosition | null
): ReadingPosition | null {
  if (!a && !b) return null;
  if (a && !b) return a;
  if (!a && b) return b;
  const ta = Date.parse(a!.updatedAt) || 0;
  const tb = Date.parse(b!.updatedAt) || 0;
  return tb > ta ? b! : a!;
}

export function mergeReadingPositions(
  serverMap: Record<string, ReadingPosition> | undefined,
  localMap: Record<string, ReadingPosition> | undefined
): Record<string, ReadingPosition> {
  const merged: Record<string, ReadingPosition> = {};
  const keys = new Set([
    ...Object.keys(serverMap || {}),
    ...Object.keys(localMap || {}),
  ]);
  for (const key of keys) {
    const newer = pickNewerPosition(serverMap?.[key], localMap?.[key]);
    if (newer) merged[key] = newer;
  }
  return merged;
}
