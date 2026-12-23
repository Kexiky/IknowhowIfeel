import { api, EndpointError, InputFile } from 'sdk';
import { isUserAllowed } from '../lib/access.js';
import { buildFullMarkdownExport, utf8ToBytes } from '../lib/markdown.js';
import { loadUserState } from '../lib/state.js';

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

  const state = await loadUserState(user.id);
  const markdown = buildFullMarkdownExport(state);
  const filename = `compassion-workbook-${new Date().toISOString().slice(0, 10)}.md`;

  if (input?.sendToChat === true) {
    const doc = new InputFile(utf8ToBytes(markdown), filename, {
      type: 'text/markdown; charset=utf-8',
    });
    await api.sendDocument({
      chat_id: user.id,
      document: doc,
      caption: 'Ваши записи из рабочей тетради «Осознанное самосострадание» в формате Markdown.',
    });
    return {
      ok: true,
      sentToChat: true,
      filename,
    };
  }

  return {
    ok: true,
    sentToChat: false,
    filename,
    markdown,
  };
}
