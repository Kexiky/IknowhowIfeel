import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ApiAuthError,
  fetchWorkbookState,
  getDefaultClientState,
  saveWorkbookState,
  type TgUserInfo,
} from '../api/client';
import type { UserState } from '../types/app';

export type SaveStatus = 'loading' | 'idle' | 'saving' | 'saved' | 'error';

export function useWorkbookState() {
  const [state, setState] = useState<UserState>(getDefaultClientState);
  const [dataDir, setDataDir] = useState<string | null>(null);
  const [mode, setMode] = useState<'local' | 'telegram'>('local');
  const [tgUser, setTgUser] = useState<TgUserInfo | null>(null);
  const [authError, setAuthError] = useState<{ code: 'unauthorized' | 'forbidden'; message: string } | null>(null);
  const [status, setStatus] = useState<SaveStatus>('loading');
  const [errorText, setErrorText] = useState<string | null>(null);
  const loadedRef = useRef(false);
  const timerRef = useRef<number | null>(null);
  const pendingStateRef = useRef<UserState | null>(null);

  useEffect(() => {
    let active = true;
    fetchWorkbookState()
      .then((res) => {
        if (!active) return;
        setState(res.state);
        setMode(res.mode || 'local');
        setTgUser(res.user || null);
        setDataDir(res.dataDir);
        setAuthError(null);
        loadedRef.current = true;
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

  return { state, updateState, status, errorText, dataDir, mode, tgUser, authError };
}
