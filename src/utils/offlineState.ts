import type { UserState } from '../types/app';

const CACHE_KEY_PREFIX = 'msc_state_cache_v1:';

export interface CachedWorkbookSnapshot {
  state: UserState;
  savedAt: string;
  dirty: boolean;
  mode: 'local' | 'telegram';
}

function getCacheKey(userId: number | null): string {
  return `${CACHE_KEY_PREFIX}${userId ?? 'local'}`;
}

function isValidUserState(raw: unknown): raw is UserState {
  if (!raw || typeof raw !== 'object') return false;
  const s = raw as Record<string, unknown>;
  if (s.version !== 1) return false;
  if (!Array.isArray(s.completedChapters)) return false;
  if (!Array.isArray(s.journal)) return false;
  if (!Array.isArray(s.testAttempts)) return false;
  if (!Array.isArray(s.practiceLogs)) return false;
  if (!s.exercises || typeof s.exercises !== 'object') return false;
  if (!s.anchors || typeof s.anchors !== 'object') return false;
  if (!s.settings || typeof s.settings !== 'object') return false;
  return true;
}

export function readCachedSnapshot(userId: number | null): CachedWorkbookSnapshot | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(getCacheKey(userId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CachedWorkbookSnapshot>;
    if (!parsed || !isValidUserState(parsed.state)) return null;
    const savedAt = typeof parsed.savedAt === 'string' ? parsed.savedAt : '';
    const dirty = Boolean(parsed.dirty);
    const mode = parsed.mode === 'telegram' ? 'telegram' : 'local';
    return {
      state: parsed.state,
      savedAt,
      dirty,
      mode,
    };
  } catch {
    return null;
  }
}

export function writeCachedSnapshot(userId: number | null, snapshot: CachedWorkbookSnapshot): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(getCacheKey(userId), JSON.stringify(snapshot));
  } catch {
    // ignore quota / privacy errors
  }
}

export function markSnapshotSynced(
  userId: number | null,
  state: UserState,
  savedAt: string,
  mode: 'local' | 'telegram'
): void {
  writeCachedSnapshot(userId, {
    state: { ...state, updatedAt: savedAt },
    savedAt,
    dirty: false,
    mode,
  });
}
