import type { UserState } from '../types/app';
import {
  callTelegramServerless,
  getTelegramInitData,
  isTelegramServerlessHost,
  type TgServerlessError,
} from '../utils/telegram';

export interface TgUserInfo {
  id: number;
  first_name: string;
  last_name: string;
  username: string;
}

export class ApiAuthError extends Error {
  code: 'unauthorized' | 'forbidden';
  constructor(code: 'unauthorized' | 'forbidden', message: string) {
    super(message);
    this.code = code;
  }
}

function buildHeaders(extra?: Record<string, string>): Record<string, string> {
  const headers: Record<string, string> = { ...(extra || {}) };
  const initData = getTelegramInitData();
  if (initData) {
    headers['X-Telegram-Init-Data'] = initData;
  }
  return headers;
}

function mapServerlessError(err: unknown): Error {
  const e = (err || {}) as TgServerlessError;
  const paramCode = e?.parameters?.code;
  if (e?.type === 'UNAUTHORIZED' || paramCode === 'unauthorized') {
    return new ApiAuthError('unauthorized', e?.message || 'Откройте рабочую тетрадь через Telegram-бота.');
  }
  if (paramCode === 'forbidden') {
    return new ApiAuthError('forbidden', e?.message || 'Доступ открыт только по приглашению.');
  }
  return new Error(e?.message || 'Ошибка Telegram Serverless');
}

export function getDefaultClientState(): UserState {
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

export async function fetchWorkbookState(): Promise<{
  state: UserState;
  mode: 'local' | 'telegram';
  user: TgUserInfo | null;
  isOwner: boolean;
  dataDir: string | null;
}> {
  if (isTelegramServerlessHost()) {
    if (!getTelegramInitData()) {
      throw new ApiAuthError('unauthorized', 'Откройте рабочую тетрадь через Telegram-бота.');
    }
    try {
      return await callTelegramServerless('getState', {});
    } catch (err) {
      throw mapServerlessError(err);
    }
  }

  const res = await fetch('/api/state', {
    cache: 'no-store',
    headers: buildHeaders(),
  });
  if (res.status === 401) {
    const data = await res.json().catch(() => null);
    throw new ApiAuthError('unauthorized', data?.message || 'Откройте тетрадь через Telegram-бота.');
  }
  if (res.status === 403) {
    const data = await res.json().catch(() => null);
    throw new ApiAuthError('forbidden', data?.message || 'Доступ открыт только по приглашению.');
  }
  if (!res.ok) {
    throw new Error(`Ошибка загрузки состояния (${res.status})`);
  }
  return res.json();
}

export async function saveWorkbookState(state: UserState): Promise<{ savedAt: string }> {
  if (isTelegramServerlessHost()) {
    try {
      return await callTelegramServerless<{ savedAt: string }>('saveState', { state });
    } catch (err) {
      throw mapServerlessError(err);
    }
  }

  const res = await fetch('/api/state', {
    method: 'PUT',
    headers: buildHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(state),
  });
  if (res.status === 401) {
    const data = await res.json().catch(() => null);
    throw new ApiAuthError('unauthorized', data?.message || 'Сессия истекла, переоткройте тетрадь из бота.');
  }
  if (res.status === 403) {
    const data = await res.json().catch(() => null);
    throw new ApiAuthError('forbidden', data?.message || 'Доступ отозван.');
  }
  if (!res.ok) {
    throw new Error(`Ошибка сохранения (${res.status})`);
  }
  return res.json();
}

export async function downloadMarkdownExport(): Promise<'sent_to_chat' | 'downloaded'> {
  if (isTelegramServerlessHost()) {
    try {
      await callTelegramServerless('exportMarkdown', { sendToChat: true });
      return 'sent_to_chat';
    } catch (err) {
      throw mapServerlessError(err);
    }
  }

  const res = await fetch('/api/export/markdown', {
    cache: 'no-store',
    headers: buildHeaders(),
  });
  if (!res.ok) {
    throw new Error(`Не удалось скачать экспорт (${res.status})`);
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `compassion-workbook-${new Date().toISOString().slice(0, 10)}.md`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  return 'downloaded';
}
