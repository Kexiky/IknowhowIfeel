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
  getLocalReadingStore,
  mergeReadingPositions,
  saveLocalReadingPositionsBulk,
} from '../utils/readingPosition';

export type SaveStatus = 'loading' | 'idle' | 'saving' | 'saved' | 'error';

export function useWorkbookState() {
  const [state, setState] = useState<UserState>(getDefaultClientState);
  const [dataDir, setDataDir] = useState<string | null>(null);
  const [mode, setMode] = useState<'local' | 'telegram'>('local');
  const [tgUser, setTgUser] = useState<TgUserInfo | null>(null);
  const [isOwner, setIsOwner] = useState(false);
  const [reminder, setReminder] = useState<ReminderSettings | null>(null);
  const [reminderSaving, setReminderSaving] = useState(false);
  const [authError, setAuthError] = useState<{ code: 'unauthorized' | 'forbidden'; message: string } | null>(null);
  const [status, setStatus] = useState<SaveStatus>('loading');
  const [serverLoaded, setServerLoaded] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);

  const stateRef = useRef<UserState>(state);
  const loadedRef = useRef(false);
  const timerRef = useRef<number | null>(null);
  const pendingStateRef = useRef<UserState | null>(null);
  const inFlightRef = useRef(false);
  const queuedSaveRef = useRef<{ state: UserState; keepalive: boolean } | null>(null);

  useEffect(() => {
    let active = true;
    fetchWorkbookState()
      .then((res) => {
        if (!active) return;
        const localStore = getLocalReadingStore();
        const mergedPositions = mergeReadingPositions(
          res.state.readingPositions,
          localStore.positions
        );
        saveLocalReadingPositionsBulk(mergedPositions);

        const baseState =
          res.state.updatedAt === null &&
          typeof document !== 'undefined' &&
          document.documentElement.dataset.theme === 'dark'
            ? { ...res.state, settings: { ...res.state.settings, theme: 'dark' as const } }
            : res.state;
        const nextState: UserState = {
          ...baseState,
          readingPositions: mergedPositions,
        };
        try {
          localStorage.setItem('msc_theme', nextState.settings.theme);
          localStorage.setItem('msc_font', nextState.settings.fontSize);
        } catch {
          // ignore storage errors
        }
        stateRef.current = nextState;
        setState(nextState);
        setMode(res.mode || 'local');
        setTgUser(res.user || null);
        setIsOwner(Boolean(res.isOwner));
        setDataDir(res.dataDir);
        setReminder(res.reminder ?? null);
        setAuthError(null);
        loadedRef.current = true;
        setServerLoaded(true);
        setStatus('idle');
      })
      .catch((err) => {
        if (!active) return;
        if (err instanceof ApiAuthError) {
          setAuthError({ code: err.code, message: err.message });
          setStatus('error');
          return;
        }
        console.error(err);
        loadedRef.current = true;
        setStatus('error');
        setErrorText('Не удалось подключиться к хранилищу');
      });
    return () => {
      active = false;
    };
  }, []);

  const drainSaveQueue = useCallback(async () => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    try {
      while (queuedSaveRef.current) {
        const job = queuedSaveRef.current;
        queuedSaveRef.current = null;
        setStatus('saving');
        setErrorText(null);
        try {
          await saveWorkbookState(job.state, { keepalive: job.keepalive });
          if (!queuedSaveRef.current) {
            setStatus('saved');
          }
        } catch (err) {
          console.error(err);
          if (err instanceof ApiAuthError) {
            setAuthError({ code: err.code, message: err.message });
          }
          if (!queuedSaveRef.current) {
            setStatus('error');
            setErrorText('Ошибка сохранения');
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

  useEffect(() => {
    const flushIfPending = () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      if (pendingStateRef.current && loadedRef.current) {
        flushSave(pendingStateRef.current, true);
      }
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        flushIfPending();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', flushIfPending);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', flushIfPending);
    };
  }, [flushSave]);

  const updateState = useCallback(
    (updater: (prev: UserState) => UserState, immediate = false) => {
      const next = updater(stateRef.current);
      stateRef.current = next;
      setState(next);

      if (!loadedRef.current) return;

      pendingStateRef.current = next;
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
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
