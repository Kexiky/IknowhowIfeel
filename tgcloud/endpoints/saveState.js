import { cache, EndpointError } from 'sdk';
import { isUserAllowed } from '../lib/access.js';
import { utf8ToBytes } from '../lib/markdown.js';
import { saveUserState } from '../lib/state.js';
import { MAX_STATE_BYTES } from '../lib/state-core.js';

export default async function (input, ctx) {
  const user = ctx?.initData?.user;
  if (!user || !user.id) {
    throw new EndpointError('Откройте рабочую тетрадь через Telegram-бота.', {
      code: 'unauthorized',
    });
  }

  if (!(await isUserAllowed(user.id))) {
    throw new EndpointError('Доступ отозван или не активирован.', {
      code: 'forbidden',
    });
  }

  const n = await cache.incr(`rl:save:${user.id}`, 1, { ttl: 60 });
  if (n > 60) {
    throw new EndpointError('Слишком частые сохранения, подождите немного.', {
      code: 'rate_limit',
    });
  }

  const incoming =
    input && typeof input === 'object' && input.state && typeof input.state === 'object'
      ? input.state
      : input;

  const serializedSize = utf8ToBytes(JSON.stringify(incoming ?? {})).length;
  if (serializedSize > MAX_STATE_BYTES) {
    throw new EndpointError('Превышен допустимый размер данных.', {
      code: 'payload_too_large',
    });
  }

  const saved = await saveUserState(user.id, incoming);
  return {
    ok: true,
    savedAt: saved.updatedAt,
    dataDir: null,
  };
}
