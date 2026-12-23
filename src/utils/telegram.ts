interface TgWebApp {
  initData?: string;
  initDataUnsafe?: {
    user?: {
      id: number;
      first_name?: string;
      last_name?: string;
      username?: string;
    };
  };
  ready?: () => void;
  expand?: () => void;
  setHeaderColor?: (color: string) => void;
  setBackgroundColor?: (color: string) => void;
}

function getWebApp(): TgWebApp | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as { Telegram?: { WebApp?: TgWebApp } };
  return w.Telegram?.WebApp || null;
}

export function getTelegramInitData(): string {
  return getWebApp()?.initData || '';
}

export function isInTelegram(): boolean {
  return Boolean(getTelegramInitData());
}

export function initTelegramWebApp(): void {
  const wa = getWebApp();
  if (!wa) return;
  try {
    wa.ready?.();
    wa.expand?.();
  } catch {
    // ignore outside Telegram
  }
}

export function syncTelegramTheme(theme: 'light' | 'dark'): void {
  const wa = getWebApp();
  if (!wa) return;
  const color = theme === 'dark' ? '#1a1c1a' : '#f4f3ee';
  const bg = theme === 'dark' ? '#121412' : '#faf9f5';
  try {
    wa.setHeaderColor?.(color);
    wa.setBackgroundColor?.(bg);
  } catch {
    // older Telegram clients
  }
}
