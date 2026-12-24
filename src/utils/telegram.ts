export interface TgServerlessError {
  type?: string;
  message?: string;
  parameters?: Record<string, unknown>;
}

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
  Serverless?: {
    call?: (
      endpointName: string,
      input: Record<string, unknown>,
      callback: (err: TgServerlessError | null, result?: unknown) => void
    ) => void;
  };
  ready?: () => void;
  expand?: () => void;
  setHeaderColor?: (color: string) => void;
  setBackgroundColor?: (color: string) => void;
  openTelegramLink?: (url: string) => void;
}

function getWebApp(): TgWebApp | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as { Telegram?: { WebApp?: TgWebApp } };
  return w.Telegram?.WebApp || null;
}

export function getTelegramInitData(): string {
  return getWebApp()?.initData || '';
}

export function getTelegramUserId(): number | null {
  const raw = getWebApp()?.initDataUnsafe?.user?.id;
  return typeof raw === 'number' && Number.isInteger(raw) && raw > 0 ? raw : null;
}

export function isInTelegram(): boolean {
  return Boolean(getTelegramInitData());
}

export function isTelegramServerlessHost(): boolean {
  if (typeof window === 'undefined') return false;
  return window.location.hostname.endsWith('.tgcloud.ai');
}

export function callTelegramServerless<T>(
  endpointName: string,
  input: Record<string, unknown> = {}
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const wa = getWebApp();
    const callFn = wa?.Serverless?.call;
    if (typeof callFn !== 'function') {
      reject({
        type: 'UNAVAILABLE',
        message: 'Обновите приложение Telegram до последней версии.',
      } satisfies TgServerlessError);
      return;
    }

    try {
      callFn(endpointName, input, (err, result) => {
        if (err) {
          reject(err);
          return;
        }
        resolve(result as T);
      });
    } catch (err) {
      reject({
        type: 'UNAVAILABLE',
        message: err instanceof Error ? err.message : 'Не удалось вызвать Telegram Serverless.',
      } satisfies TgServerlessError);
    }
  });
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

export function openTelegramShare(url: string, text: string): void {
  const shareUrl = `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`;
  const wa = getWebApp();
  if (wa && typeof wa.openTelegramLink === 'function') {
    try {
      wa.openTelegramLink(shareUrl);
      return;
    } catch {
      // fallback below
    }
  }
  window.open(shareUrl, '_blank', 'noopener,noreferrer');
}
