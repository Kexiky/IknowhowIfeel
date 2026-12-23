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
  const loadedRef = useRef(false);
  const timerRef = useRef<number | null>(null);
  const pendingStateRef = useRef<UserState | null>(null);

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

  const flushSave = useCallback(async (nextState: UserState) => {
    pendingStateRef.current = null;
    setStatus('saving');
    setErrorText(null);
    try {
      await saveWorkbookState(nextState);
      setStatus('saved');
    } catch (err) {
      console.error(err);
      if (err instanceof ApiAuthError) {
        setAuthError({ code: err.code, message: err.message });
      }
      setStatus('error');
      setErrorText('Ошибка сохранения');
    }
  }, []);

  useEffect(() => {
    const flushIfPending = () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      if (pendingStateRef.current && loadedRef.current) {
        void flushSave(pendingStateRef.current);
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
      setState((prev) => {
        const next = updater(prev);
        if (loadedRef.current) {
          pendingStateRef.current = next;
          if (timerRef.current !== null) {
            window.clearTimeout(timerRef.current);
            timerRef.current = null;
          }
          if (immediate) {
            void flushSave(next);
          } else {
            setStatus('saving');
            timerRef.current = window.setTimeout(() => {
              if (pendingStateRef.current) {
                void flushSave(pendingStateRef.current);
              }
            }, 600);
          }
        }
        return next;
      });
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
