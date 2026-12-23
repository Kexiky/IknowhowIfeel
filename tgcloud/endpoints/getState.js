import { EndpointError } from 'sdk';
import { isOwner, isUserAllowed, touchUser } from '../lib/access.js';
import { getReminder } from '../lib/reminders.js';
import { loadUserState } from '../lib/state.js';

export default async function (_input, ctx) {
  const user = ctx?.initData?.user;
  if (!user || !user.id) {
    throw new EndpointError('Откройте рабочую тетрадь через Telegram-бота.', {
      code: 'unauthorized',
    });
  }

  if (!(await isUserAllowed(user.id))) {
    throw new EndpointError(
      'Доступ к рабочей тетради открыт только по приглашению (инвайт-ссылке).',
      { code: 'forbidden' }
    );
  }

  await touchUser(user);
  const state = await loadUserState(user.id);
  const rem = await getReminder(user.id);

  return {
    state,
    mode: 'telegram',
    user: {
      id: user.id,
      first_name: user.first_name || '',
      last_name: user.last_name || '',
      username: user.username || '',
    },
    isOwner: isOwner(user.id),
    dataDir: null,
    reminder: {
      enabled: rem.enabled,
      timeLocal: rem.timeLocal,
      tzOffsetMin: rem.tzOffsetMin,
    },
  };
}
