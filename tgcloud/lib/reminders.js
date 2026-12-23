import { db } from 'sdk';
import { eq } from 'sdk/db';
import { reminders } from '../schema.js';
import { escapeHtml } from './bot-ui.js';
import { WEBAPP_URL } from './config.js';
import { loadUserState } from './state.js';

export const DEFAULT_TIME = '20:00';
export const DEFAULT_TZ_OFFSET = 180; // UTC+3

const REMINDER_MESSAGES = [
  '🌿 <b>Минутка доброты к себе.</b>\nКак вы сейчас? Если день был непростым, положите руку на сердце и сделайте три мягких вдоха и выдоха.',
  '☕ <b>Бережная пауза.</b>\nВспомните: «Трудности — часть человеческого опыта, я не один(а)». Несколько строк в дневнике помогут поддержать себя.',
  '🤍 <b>Перерыв на самосострадание.</b>\nЧто бы вы сейчас сказали близкому другу на вашем месте? Попробуйте адресовать эти слова себе.',
  '🌸 <b>Успокаивающее прикосновение.</b>\nЛадонь на груди, на щеке или мягкое объятие — тело отлично понимает язык заботы. Уделите себе 2 минуты.',
  '✨ <b>Заметьте одно хорошее.</b>\nДаже в сложном дне есть маленькие опоры. Отметьте в тетради, за что вы можете поблагодарить сегодняшний день или себя.',
  '🍃 <b>Без спешки и оценок.</b>\nОсознанность — это просто заметить, что происходит внутри. Загляните в дневник самосострадания на пару минут.',
  '🫶 <b>Слова поддержки.</b>\nПусть сегодня вам будет чуть теплее и спокойнее. Какая забота нужна вам прямо сейчас?',
  '🌙 <b>Мягкое завершение дня.</b>\nОтпустите напряжение из плеч и челюсти. Вы сделали достаточно на сегодня — и заслуживаете доброго отношения.',
  '💧 <b>Неформальная практика.</b>\nНеобязательно долго медитировать: 3 минуты осознанного дыхания или тёплый чай уже считаются практикой.',
  '🕯 <b>Ваше тихое пространство.</b>\nРабочая тетрадь ждёт вас без дедлайнов и требований — заходите только если это откликается сейчас.',
];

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
  if (rem.lastSentDate === local.dateStr) {
    return { due: false, dateStr: local.dateStr };
  }
  const normalizedTime = parseTimeLocal(rem.timeLocal);
  if (!normalizedTime) return { due: false, dateStr: local.dateStr };
  const [hh, mm] = normalizedTime.split(':').map(Number);
  const targetMin = hh * 60 + mm;
  const due = local.minutesOfDay >= targetMin && local.minutesOfDay < targetMin + 45;
  return { due, dateStr: local.dateStr };
}

export async function getReminder(userId) {
  const id = Number(userId);
  const row = await db.select().from(reminders).where(eq(reminders.userId, id)).get();
  if (!row) {
    return {
      userId: id,
      enabled: false,
      timeLocal: DEFAULT_TIME,
      tzOffsetMin: DEFAULT_TZ_OFFSET,
      lastSentDate: '',
    };
  }
  return {
    userId: row.userId,
    enabled: Boolean(row.enabled),
    timeLocal: parseTimeLocal(row.timeLocal) || DEFAULT_TIME,
    tzOffsetMin: Number.isFinite(row.tzOffsetMin) ? row.tzOffsetMin : DEFAULT_TZ_OFFSET,
    lastSentDate: row.lastSentDate || '',
  };
}

export async function setReminder(userId, patch = {}) {
  const id = Number(userId);
  const current = await getReminder(id);

  let nextEnabled = current.enabled;
  if (typeof patch.enabled === 'boolean') {
    nextEnabled = patch.enabled;
  }

  let nextTime = current.timeLocal;
  if (patch.timeLocal !== undefined) {
    const parsed = parseTimeLocal(patch.timeLocal);
    if (!parsed) {
      throw new Error('INVALID_TIME');
    }
    nextTime = parsed;
  }

  let nextTz = current.tzOffsetMin;
  if (patch.tzOffsetMin !== undefined && Number.isFinite(Number(patch.tzOffsetMin))) {
    nextTz = Math.max(-720, Math.min(840, Math.round(Number(patch.tzOffsetMin))));
  }

  let nextLastSentDate = current.lastSentDate;
  if (nextTime !== current.timeLocal || nextTz !== current.tzOffsetMin) {
    const local = getUserLocalClock(Date.now(), nextTz);
    const [hh, mm] = nextTime.split(':').map(Number);
    const targetMin = hh * 60 + mm;
    if (local.minutesOfDay < targetMin) {
      nextLastSentDate = '';
    }
  }

  const nowIso = new Date().toISOString();
  await db
    .insert(reminders)
    .values({
      userId: id,
      enabled: nextEnabled,
      timeLocal: nextTime,
      tzOffsetMin: nextTz,
      lastSentDate: nextLastSentDate,
      updatedAt: nowIso,
    })
    .onConflictDoUpdate({
      target: reminders.userId,
      set: {
        enabled: nextEnabled,
        timeLocal: nextTime,
        tzOffsetMin: nextTz,
        lastSentDate: nextLastSentDate,
        updatedAt: nowIso,
      },
    })
    .run();

  return {
    enabled: nextEnabled,
    timeLocal: nextTime,
    tzOffsetMin: nextTz,
  };
}

export async function markReminderSent(userId, dateStr) {
  await db
    .update(reminders)
    .set({ lastSentDate: dateStr, updatedAt: new Date().toISOString() })
    .where(eq(reminders.userId, Number(userId)))
    .run();
}

export async function disableReminder(userId) {
  const id = Number(userId);
  const current = await getReminder(id);
  const nowIso = new Date().toISOString();
  await db
    .insert(reminders)
    .values({
      userId: id,
      enabled: false,
      timeLocal: current.timeLocal,
      tzOffsetMin: current.tzOffsetMin,
      lastSentDate: current.lastSentDate,
      updatedAt: nowIso,
    })
    .onConflictDoUpdate({
      target: reminders.userId,
      set: {
        enabled: false,
        updatedAt: nowIso,
      },
    })
    .run();
  return {
    enabled: false,
    timeLocal: current.timeLocal,
    tzOffsetMin: current.tzOffsetMin,
  };
}

export async function listEnabledReminders() {
  return db.select().from(reminders).where(eq(reminders.enabled, true)).all();
}

export async function buildReminderPayload(userId, nowMs = Date.now()) {
  const local = getUserLocalClock(nowMs, DEFAULT_TZ_OFFSET);
  const idx = Math.abs(local.dayOfYear + Number(userId)) % REMINDER_MESSAGES.length;
  let text = REMINDER_MESSAGES[idx];

  try {
    const state = await loadUserState(userId);
    const phrases = state?.anchors?.personalPhrases;
    if (Array.isArray(phrases) && phrases.length > 0) {
      const phrase = phrases[Math.abs(local.dayOfYear) % phrases.length];
      if (phrase && String(phrase).trim()) {
        text += `\n\n<i>Ваша фраза: «${escapeHtml(String(phrase).trim())}»</i>`;
      }
    }
  } catch {
    // send reminder even if state lookup fails
  }

  return {
    text,
    parse_mode: 'HTML',
    reply_markup: {
      inline_keyboard: [
        [
          { text: '✍️ Дневник', web_app: { url: `${WEBAPP_URL}/#journal` } },
          { text: '🧘 Практики', web_app: { url: `${WEBAPP_URL}/#practices` } },
        ],
        [{ text: '🔕 Выключить напоминания', callback_data: 'rem_off' }],
      ],
    },
  };
}

export function buildReminderMenu(rem) {
  const statusLine = rem.enabled
    ? `🔔 <b>Напоминания включены</b> — каждый день около <b>${escapeHtml(rem.timeLocal)}</b> (${formatTzOffset(rem.tzOffsetMin)})`
    : `🔕 <b>Напоминания выключены</b> (выбрано время ${escapeHtml(rem.timeLocal)}, ${formatTzOffset(rem.tzOffsetMin)})`;

  const text =
    `${statusLine}\n\n` +
    'Это мягкие сообщения раз в день — без упрёков и счётчиков пропусков. ' +
    'Если в тетради есть ваши фразы любящей доброты, бот бережно добавит одну из них.\n\n' +
    'Выберите время кнопкой ниже или отправьте:\n' +
    '• <code>/remind 21:15</code> — своё время\n' +
    '• <code>/remind tz +5</code> — часовой пояс\n' +
    '• <code>/remind off</code> — выключить';

  const presets = ['09:00', '13:00', '20:00', '21:30'];
  const presetRow = presets.map((t) => ({
    text: rem.enabled && rem.timeLocal === t ? `• ${t}` : t,
    callback_data: `rem_set:${t}`,
  }));

  const toggleBtn = rem.enabled
    ? { text: '🔕 Выключить', callback_data: 'rem_off' }
    : { text: `🔔 Включить на ${rem.timeLocal}`, callback_data: 'rem_on' };

  return {
    text,
    parse_mode: 'HTML',
    reply_markup: {
      inline_keyboard: [
        presetRow,
        [toggleBtn],
        [{ text: '✉️ Прислать пример сейчас', callback_data: 'rem_test' }],
      ],
    },
  };
}
