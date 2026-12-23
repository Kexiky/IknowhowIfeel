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

export interface ReminderSettings {
  enabled: boolean;
  timeLocal: string;
  tzOffsetMin: number;
}

export interface AdminInvite {
  code: string;
  createdBy: number;
  createdAt: string;
  expiresAt: string;
  maxUses: number;
  uses: number;
  label: string;
  revoked: boolean;
}

export interface AdminUser {
  id: number;
  first_name: string;
  last_name: string;
  username: string;
  inviteLabel: string;
  joinedAt: string;
  isOwner: boolean;
}

export interface AdminAccessResponse {
  ok: boolean;
  botUsername: string;
  invites: AdminInvite[];
  users: AdminUser[];
  invite?: AdminInvite;
  inviteUrl?: string;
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
  const initialTheme: 'light' | 'dark' =
    typeof document !== 'undefined' && document.documentElement.dataset.theme === 'dark'
      ? 'dark'
      : 'light';
  const rawFont = typeof document !== 'undefined' ? document.documentElement.dataset.font : '';
  const initialFontSize: 'sm' | 'md' | 'lg' =
    rawFont === 'sm' || rawFont === 'md' || rawFont === 'lg' ? rawFont : 'md';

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
      theme: initialTheme,
      fontSize: initialFontSize,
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
  reminder?: ReminderSettings | null;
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

export async function saveWorkbookState(
  state: UserState,
  opts?: { keepalive?: boolean }
): Promise<{ savedAt: string }> {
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
    keepalive: Boolean(opts?.keepalive),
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

export async function saveReminderSettings(
  settings: ReminderSettings
): Promise<{ ok: boolean; reminder: ReminderSettings }> {
  if (!isTelegramServerlessHost()) {
    throw new Error('Напоминания доступны только в Telegram Mini App.');
  }
  try {
    return await callTelegramServerless<{ ok: boolean; reminder: ReminderSettings }>(
      'setReminder',
      settings as unknown as Record<string, unknown>
    );
  } catch (err) {
    throw mapServerlessError(err);
  }
}

async function callAdminAccess(input: Record<string, unknown>): Promise<AdminAccessResponse> {
  if (!isTelegramServerlessHost()) {
    throw new Error('Панель управления доступом работает в Telegram Mini App.');
  }
  try {
    return await callTelegramServerless<AdminAccessResponse>('adminAccess', input);
  } catch (err) {
    throw mapServerlessError(err);
  }
}

export function fetchAdminAccess(): Promise<AdminAccessResponse> {
  return callAdminAccess({ action: 'list' });
}

export function createAdminInvite(params: {
  label?: string;
  maxUses?: number;
  expiresInDays?: number;
}): Promise<AdminAccessResponse> {
  return callAdminAccess({ action: 'createInvite', ...params });
}

export function revokeAdminInvite(code: string): Promise<AdminAccessResponse> {
  return callAdminAccess({ action: 'revokeInvite', code });
}

export function revokeAdminUser(targetUserId: number): Promise<AdminAccessResponse> {
  return callAdminAccess({ action: 'revokeUser', targetUserId });
}
