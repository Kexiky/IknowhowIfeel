import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ApiAuthError,
  fetchWorkbookState,
  getDefaultClientState,
  saveReminderSettings,
  saveWorkbookState,
  type ReminderSettings,
  type TgUserInfo,
} from '../api/client';
import type { UserState } from '../types/app';
import {
  markSnapshotSynced,
  readCachedSnapshot,
  writeCachedSnapshot,
} from '../utils/offlineState';
import {
  getLocalReadingStore,
  mergeReadingPositions,
  saveLocalReadingPositionsBulk,
} from '../utils/readingPosition';
import { getTelegramUserId } from '../utils/telegram';

export type SaveStatus = 'loading' | 'idle' | 'saving' | 'saved' | 'offline' | 'error';

export function useWorkbookState() {
  const initialUserIdRef = useRef<number | null>(getTelegramUserId());
  const initialSnapshotRef = useRef(readCachedSnapshot(initialUserIdRef.current));

  const [state, setState] = useState<UserState>(() => {
    const cached = initialSnapshotRef.current;
    if (cached) {
      return cached.state;
    }
    return getDefaultClientState();
  });
  const [dataDir, setDataDir] = useState<string | null>(null);
  const [mode, setMode] = useState<'local' | 'telegram'>(
    () => initialSnapshotRef.current?.mode || 'local'
  );
  const [tgUser, setTgUser] = useState<TgUserInfo | null>(null);
  const [isOwner, setIsOwner] = useState(false);
  const [reminder, setReminder] = useState<ReminderSettings | null>(null);
  const [reminderSaving, setReminderSaving] = useState(false);
  const [authError, setAuthError] = useState<{ code: 'unauthorized' | 'forbidden'; message: string } | null>(null);
  const [status, setStatus] = useState<SaveStatus>(() =>
    typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'loading'
  );
  const [serverLoaded, setServerLoaded] = useState(false);
  const [isOffline, setIsOffline] = useState(() =>
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );
  const [hasUnsyncedChanges, setHasUnsyncedChanges] = useState(() =>
    Boolean(initialSnapshotRef.current?.dirty)
  );
  const [syncedOfflineCount, setSyncedOfflineCount] = useState(0);
  const [errorText, setErrorText] = useState<string | null>(null);

  const stateRef = useRef<UserState>(state);
  const modeRef = useRef<'local' | 'telegram'>(mode);
  const activeUserIdRef = useRef<number | null>(initialUserIdRef.current);
  const loadedRef = useRef(false);
  const serverLoadedRef = useRef(false);
  const loadingServerRef = useRef(false);
  const hasUnsyncedChangesRef = useRef(Boolean(initialSnapshotRef.current?.dirty));
  const timerRef = useRef<number | null>(null);
  const pendingStateRef = useRef<UserState | null>(null);
  const inFlightRef = useRef(false);
  const queuedSaveRef = useRef<{ state: UserState; keepalive: boolean } | null>(null);

  const drainSaveQueue = useCallback(async () => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    try {
      while (queuedSaveRef.current) {
        const job = queuedSaveRef.current;
        queuedSaveRef.current = null;
        const wasOfflineDirty = hasUnsyncedChangesRef.current;

        if (typeof navigator !== 'undefined' && !navigator.onLine) {
          hasUnsyncedChangesRef.current = true;
          setHasUnsyncedChanges(true);
          setIsOffline(true);
          setStatus('offline');
          setErrorText('Сохранено локально · синхронизируем при появлении сети');
          pendingStateRef.current = job.state;
          break;
        }

        setStatus('saving');
        setErrorText(null);
        try {
          const saved = await saveWorkbookState(job.state, { keepalive: job.keepalive });
          const savedAt = saved?.savedAt || new Date().toISOString();
          markSnapshotSynced(activeUserIdRef.current, job.state, savedAt, modeRef.current);
          if (!queuedSaveRef.current) {
            hasUnsyncedChangesRef.current = false;
            setHasUnsyncedChanges(false);
            setIsOffline(false);
            setStatus('saved');
            if (wasOfflineDirty) {
              setSyncedOfflineCount((c) => c + 1);
            }
          }
        } catch (err) {
          console.error(err);
          if (err instanceof ApiAuthError) {
            setAuthError({ code: err.code, message: err.message });
            if (!queuedSaveRef.current) {
              setStatus('error');
              setErrorText(err.message);
            }
          } else {
            // Keep snapshot marked dirty in localStorage for automatic retry on reconnect
            writeCachedSnapshot(activeUserIdRef.current, {
              state: job.state,
              savedAt: new Date().toISOString(),
              dirty: true,
              mode: modeRef.current,
            });
            hasUnsyncedChangesRef.current = true;
            setHasUnsyncedChanges(true);
            setIsOffline(true);
            if (!queuedSaveRef.current) {
              setStatus('offline');
              setErrorText('Сохранено на устройстве · отправим при подключении');
            }
          }
        }
      }
    } finally {
      inFlightRef.current = false;
    }
  }, []);

  const flushSave = useCallback(
    (nextState: UserState, keepalive = false) => {
      pendingStateRef.current = null;
      queuedSaveRef.current = { state: nextState, keepalive };
      void drainSaveQueue();
    },
    [drainSaveQueue]
  );

  const loadFromServer = useCallback(async () => {
    if (loadingServerRef.current) return;
    loadingServerRef.current = true;
    try {
      const res = await fetchWorkbookState();
      const activeUserId = res.user?.id ?? activeUserIdRef.current;
      activeUserIdRef.current = activeUserId;
      const nextMode = res.mode || 'local';
      modeRef.current = nextMode;

      const cached = readCachedSnapshot(activeUserId);
      const localStore = getLocalReadingStore();
      const mergedPositions = mergeReadingPositions(
        mergeReadingPositions(res.state.readingPositions, cached?.state?.readingPositions),
        localStore.positions
      );
      saveLocalReadingPositionsBulk(mergedPositions);

      const serverTs = Date.parse(res.state.updatedAt || '') || 0;
      const cachedTs = Date.parse(cached?.savedAt || '') || 0;
      const shouldKeepDirtyCache = Boolean(cached?.dirty && cachedTs >= serverTs);

      let nextState: UserState;
      if (shouldKeepDirtyCache && cached) {
        nextState = {
          ...cached.state,
          readingPositions: mergedPositions,
        };
      } else {
        const baseState =
          res.state.updatedAt === null &&
          typeof document !== 'undefined' &&
          document.documentElement.dataset.theme === 'dark'
            ? { ...res.state, settings: { ...res.state.settings, theme: 'dark' as const } }
            : res.state;
        nextState = {
          ...baseState,
          readingPositions: mergedPositions,
        };
        markSnapshotSynced(
          activeUserId,
          nextState,
          nextState.updatedAt || new Date().toISOString(),
          nextMode
        );
      }

      try {
        localStorage.setItem('msc_theme', nextState.settings.theme);
        localStorage.setItem('msc_font', nextState.settings.fontSize);
      } catch {
        // ignore storage errors
      }

      stateRef.current = nextState;
      setState(nextState);
      setMode(nextMode);
      setTgUser(res.user || null);
      setIsOwner(Boolean(res.isOwner));
      setDataDir(res.dataDir);
      setReminder(res.reminder ?? null);
      setAuthError(null);
      setIsOffline(false);
      setErrorText(null);
      loadedRef.current = true;
      serverLoadedRef.current = true;
      setServerLoaded(true);

      if (shouldKeepDirtyCache) {
        hasUnsyncedChangesRef.current = true;
        setHasUnsyncedChanges(true);
        flushSave(nextState);
      } else {
        hasUnsyncedChangesRef.current = false;
        setHasUnsyncedChanges(false);
        setStatus('idle');
      }
    } catch (err) {
      if (err instanceof ApiAuthError) {
        setAuthError({ code: err.code, message: err.message });
        setStatus('error');
        return;
      }
      console.error(err);
      loadedRef.current = true;
      setIsOffline(true);
      setStatus('offline');
      setErrorText('Нет сети — работаем с локальной копией');
    } finally {
      loadingServerRef.current = false;
    }
  }, [flushSave]);

  useEffect(() => {
    void loadFromServer();
  }, [loadFromServer]);

  useEffect(() => {
    const flushIfPending = () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      if (pendingStateRef.current && loadedRef.current) {
        if (typeof navigator === 'undefined' || navigator.onLine) {
          flushSave(pendingStateRef.current, true);
        }
      }
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        flushIfPending();
      }
    };
    const onOffline = () => {
      setIsOffline(true);
      setStatus('offline');
      setErrorText('Нет сети — записи сохраняются на устройстве');
    };
    const onOnline = () => {
      setIsOffline(false);
      if (!serverLoadedRef.current) {
        void loadFromServer();
      } else if (hasUnsyncedChangesRef.current || pendingStateRef.current) {
        flushSave(stateRef.current);
      } else {
        setStatus('saved');
        setErrorText(null);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', flushIfPending);
    window.addEventListener('offline', onOffline);
    window.addEventListener('online', onOnline);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', flushIfPending);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('online', onOnline);
    };
  }, [flushSave, loadFromServer]);

  const updateState = useCallback(
    (updater: (prev: UserState) => UserState, immediate = false) => {
      const next = updater(stateRef.current);
      stateRef.current = next;
      setState(next);

      if (!loadedRef.current) return;

      // Always persist synchronously on the device first so offline edits survive abrupt closes
      writeCachedSnapshot(activeUserIdRef.current, {
        state: next,
        savedAt: new Date().toISOString(),
        dirty: true,
        mode: modeRef.current,
      });
      hasUnsyncedChangesRef.current = true;
      setHasUnsyncedChanges(true);

      pendingStateRef.current = next;
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }

      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setIsOffline(true);
        setStatus('offline');
        setErrorText('Сохранено локально · синхронизируем при появлении сети');
        return;
      }

      if (immediate) {
        flushSave(next);
      } else {
        setStatus('saving');
        timerRef.current = window.setTimeout(() => {
          if (pendingStateRef.current) {
            flushSave(pendingStateRef.current);
          }
        }, 600);
      }
    },
    [flushSave]
  );

  const retrySync = useCallback(() => {
    if (!serverLoadedRef.current) {
      void loadFromServer();
    } else {
      flushSave(stateRef.current);
    }
  }, [flushSave, loadFromServer]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const updateReminder = useCallback(async (next: ReminderSettings): Promise<ReminderSettings> => {
    setReminderSaving(true);
    try {
      const res = await saveReminderSettings(next);
      setReminder(res.reminder);
      return res.reminder;
    } finally {
      setReminderSaving(false);
    }
  }, []);

  return {
    state,
    updateState,
    status,
    serverLoaded,
    isOffline,
    hasUnsyncedChanges,
    syncedOfflineCount,
    retrySync,
    errorText,
    dataDir,
    mode,
    tgUser,
    isOwner,
    authError,
    reminder,
    reminderSaving,
    updateReminder,
  };
}
