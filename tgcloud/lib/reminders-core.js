export const DEFAULT_TIME = '20:00';
export const DEFAULT_TZ_OFFSET = 180; // UTC+3
export const REMINDER_WINDOW_MIN = 45;

export function parseTimeLocal(str) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(str || '').trim());
  if (!m) return null;
  const hh = Number(m[1]);
  const mm = Number(m[2]);
  if (!Number.isInteger(hh) || !Number.isInteger(mm) || hh < 0 || hh > 23 || mm < 0 || mm > 59) {
    return null;
  }
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

export function parseTzOffset(str) {
  const raw = String(str || '').trim().replace(/^utc\s*/i, '').replace(/^gmt\s*/i, '');
  const m = /^([+-]?)(\d{1,2})(?::(\d{2}))?$/.exec(raw);
  if (!m) return null;
  const sign = m[1] === '-' ? -1 : 1;
  const hh = Number(m[2]);
  const mm = m[3] ? Number(m[3]) : 0;
  if (mm < 0 || mm > 59) return null;
  const total = sign * (hh * 60 + mm);
  if (total < -720 || total > 840) return null;
  return total;
}

export function formatTzOffset(offsetMin) {
  const n = Math.round(Number(offsetMin) || 0);
  const sign = n < 0 ? '-' : '+';
  const abs = Math.abs(n);
  const hh = Math.floor(abs / 60);
  const mm = abs % 60;
  return mm > 0 ? `UTC${sign}${hh}:${String(mm).padStart(2, '0')}` : `UTC${sign}${hh}`;
}

export function getUserLocalClock(nowMs, tzOffsetMin) {
  const offsetMs = (Number(tzOffsetMin) || 0) * 60 * 1000;
  const shifted = new Date(nowMs + offsetMs);
  const y = shifted.getUTCFullYear();
  const mo = shifted.getUTCMonth() + 1;
  const d = shifted.getUTCDate();
  const hh = shifted.getUTCHours();
  const mm = shifted.getUTCMinutes();
  const startOfYear = Date.UTC(y, 0, 0);
  const dayOfYear = Math.floor((shifted.getTime() - startOfYear) / 86400000);
  return {
    dateStr: `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
    minutesOfDay: hh * 60 + mm,
    dayOfYear,
  };
}

export function isReminderDue(rem, nowMs = Date.now()) {
  if (!rem || !rem.enabled) return { due: false, dateStr: '' };
  const local = getUserLocalClock(nowMs, rem.tzOffsetMin);
  const normalizedTime = parseTimeLocal(rem.timeLocal);
  if (!normalizedTime) return { due: false, dateStr: local.dateStr };
  const [hh, mm] = normalizedTime.split(':').map(Number);
  const targetMin = hh * 60 + mm;

  // Окно в пределах текущих суток
  if (local.minutesOfDay >= targetMin && local.minutesOfDay < targetMin + REMINDER_WINDOW_MIN) {
    return {
      due: rem.lastSentDate !== local.dateStr,
      dateStr: local.dateStr,
    };
  }

  // Перенос окна через полночь (например, для 23:16–23:59)
  const overflow = targetMin + REMINDER_WINDOW_MIN - 1440;
  if (overflow > 0 && local.minutesOfDay < overflow) {
    const yesterday = getUserLocalClock(nowMs - 86400000, rem.tzOffsetMin);
    return {
      due: rem.lastSentDate !== yesterday.dateStr,
      dateStr: yesterday.dateStr,
    };
  }

  return { due: false, dateStr: local.dateStr };
}
