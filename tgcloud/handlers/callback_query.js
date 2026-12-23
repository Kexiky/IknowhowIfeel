import { api } from 'sdk';
import { isOwner, revokeInvite, revokeUser } from '../lib/access.js';
import { sendInvitesList, sendUsersList, setUserMenuButton } from '../lib/bot-ui.js';

export default async function (cb) {
  if (!cb || !cb.from || !cb.message) return;
  const userId = cb.from.id;
  const chatId = cb.message.chat.id;
  const messageId = cb.message.message_id;
  const data = String(cb.data || '');

  if (!isOwner(userId)) {
    await api.answerCallbackQuery({
      callback_query_id: cb.id,
      text: 'Доступно только владельцу',
      show_alert: true,
    });
    return;
  }

  if (data.startsWith('rev_inv:')) {
    const code = data.slice('rev_inv:'.length);
    const ok = await revokeInvite(code);
    await api.answerCallbackQuery({
      callback_query_id: cb.id,
      text: ok ? 'Инвайт отозван' : 'Инвайт не найден',
    });
    await sendInvitesList(chatId, messageId);
    return;
  }

  if (data.startsWith('rev_usr:')) {
    const targetId = Number(data.slice('rev_usr:'.length));
    const res = await revokeUser(targetId);
    if (res.ok) {
      await setUserMenuButton(targetId, false);
    }
    await api.answerCallbackQuery({
      callback_query_id: cb.id,
      text: res.ok ? 'Доступ отозван' : 'Не удалось отозвать',
    });
    await sendUsersList(chatId, messageId);
    return;
  }

  await api.answerCallbackQuery({ callback_query_id: cb.id });
}
