import { EndpointError } from 'sdk';
import { isUserAllowed } from '../lib/access.js';
import { parseTimeLocal, setReminder } from '../lib/reminders.js';

export default async function (input, ctx) {
  const user = ctx?.initData?.user;
  if (!user || !user.id) {
    throw new EndpointError('Откройте рабочую тетрадь через Telegram-бота.', {
      code: 'unauthorized',
    });
  }

  if (!(await isUserAllowed(user.id))) {
    throw new EndpointError('Доступ открыт только по приглашению.', {
      code: 'forbidden',
    });
  }

  const patch = {};
  if (input && typeof input === 'object') {
    if (typeof input.enabled === 'boolean') {
      patch.enabled = input.enabled;
    }
    if (input.timeLocal !== undefined) {
      const parsed = parseTimeLocal(input.timeLocal);
      if (!parsed) {
        throw new EndpointError('Неверный формат времени. Используйте ЧЧ:ММ (например, 20:00).', {
          code: 'invalid_time',
        });
      }
      patch.timeLocal = parsed;
    }
    if (input.tzOffsetMin !== undefined && Number.isFinite(Number(input.tzOffsetMin))) {
      patch.tzOffsetMin = Math.round(Number(input.tzOffsetMin));
    }
  }

  const reminder = await setReminder(user.id, patch);
  return { ok: true, reminder };
}
