import { api, BotApiError } from 'sdk';
import { isUserAllowed } from '../lib/access.js';
import {
  buildReminderPayload,
  disableReminder,
  isReminderDue,
  listEnabledReminders,
  markReminderSent,
} from '../lib/reminders.js';

export default async function (_input, _ctx) {
  const nowMs = Date.now();
  const rows = await listEnabledReminders();
  let checked = 0;
  let sent = 0;
  let disabled = 0;

  for (const rem of rows) {
    checked += 1;
    const { due, dateStr } = isReminderDue(rem, nowMs);
    if (!due) continue;

    if (!(await isUserAllowed(rem.userId))) {
      continue;
    }

    try {
      const payload = await buildReminderPayload(rem.userId, nowMs, rem.tzOffsetMin);
      await api.sendMessage({ chat_id: rem.userId, ...payload });
      await markReminderSent(rem.userId, dateStr);
      sent += 1;
    } catch (err) {
      if (
        err instanceof BotApiError &&
        (err.code === 403 || (err.code === 400 && /chat not found/i.test(err.description || '')))
      ) {
        await disableReminder(rem.userId);
        disabled += 1;
        console.warn(`[sendReminders] Disabled for ${rem.userId}: ${err.description}`);
      } else {
        console.warn(
          `[sendReminders] Failed for ${rem.userId}:`,
          err?.description || err?.message || err
        );
      }
    }
  }

  console.info('[sendReminders]', { checked, sent, disabled });
  return { checked, sent, disabled };
}
