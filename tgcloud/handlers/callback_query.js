import { api } from 'sdk';
import { isOwner, isUserAllowed, revokeInvite, revokeUser } from '../lib/access.js';
import {
  sendCreatedInviteMessage,
  sendInvitesList,
  sendUsersList,
  setUserMenuButton,
} from '../lib/bot-ui.js';
import { createInvite } from '../lib/access.js';
import {
  buildReminderMenu,
  buildReminderPayload,
  disableReminder,
  getReminder,
  parseTimeLocal,
  setReminder,
} from '../lib/reminders.js';

export default async function (cb) {
  if (!cb || !cb.from || !cb.message) return;
  const userId = cb.from.id;
  const chatId = cb.message.chat.id;
  const messageId = cb.message.message_id;
  const data = String(cb.data || '');

  if (data.startsWith('rem_')) {
    if (!(await isUserAllowed(userId))) {
      await api.answerCallbackQuery({
        callback_query_id: cb.id,
        text: 'Доступ открыт только по приглашению',
        show_alert: true,
      });
      return;
    }

    if (data === 'rem_test') {
      const rem = await getReminder(userId);
      const payload = await buildReminderPayload(userId, Date.now(), rem.tzOffsetMin);
      await api.sendMessage({ chat_id: chatId, ...payload });
      await api.answerCallbackQuery({ callback_query_id: cb.id, text: 'Отправлено!' });
      return;
    }

    if (data.startsWith('rem_set:')) {
      const parsedTime = parseTimeLocal(data.slice('rem_set:'.length));
      if (!parsedTime) {
        await api.answerCallbackQuery({ callback_query_id: cb.id, text: 'Неверное время' });
        return;
      }
      const rem = await setReminder(userId, { enabled: true, timeLocal: parsedTime });
      await api.answerCallbackQuery({
        callback_query_id: cb.id,
        text: `Напоминания включены на ${parsedTime}`,
      });
      try {
        await api.editMessageText({
          chat_id: chatId,
          message_id: messageId,
          ...buildReminderMenu(rem),
        });
      } catch {
        // ignore message not modified
      }
      return;
    }

    if (data === 'rem_on') {
      const rem = await setReminder(userId, { enabled: true });
      await api.answerCallbackQuery({
        callback_query_id: cb.id,
        text: `Напоминания включены (${rem.timeLocal})`,
      });
      try {
        await api.editMessageText({
          chat_id: chatId,
          message_id: messageId,
          ...buildReminderMenu(rem),
        });
      } catch {
        // ignore message not modified
      }
      return;
    }

    if (data === 'rem_off') {
      const rem = await disableReminder(userId);
      await api.answerCallbackQuery({
        callback_query_id: cb.id,
        text: 'Напоминания отключены',
      });
      const isMenuMsg = /Напоминания (включены|выключены)/i.test(cb.message.text || '');
      try {
        if (isMenuMsg) {
          await api.editMessageText({
            chat_id: chatId,
            message_id: messageId,
            ...buildReminderMenu(rem),
          });
        } else {
          await api.editMessageReplyMarkup({
            chat_id: chatId,
            message_id: messageId,
            reply_markup: { inline_keyboard: [] },
          });
          await api.sendMessage({
            chat_id: chatId,
            text: '🔕 Ежедневные напоминания выключены. Включить обратно можно командой /remind.',
          });
        }
      } catch {
        // ignore message not modified
      }
      return;
    }

    await api.answerCallbackQuery({ callback_query_id: cb.id });
    return;
  }

  if (!isOwner(userId)) {
    await api.answerCallbackQuery({
      callback_query_id: cb.id,
      text: 'Доступно только владельцу',
      show_alert: true,
    });
    return;
  }

  if (data === 'adm_quick_inv') {
    const invite = await createInvite({
      createdBy: userId,
      maxUses: 1,
      label: '',
      expiresInDays: 7,
    });
    await api.answerCallbackQuery({
      callback_query_id: cb.id,
      text: 'Инвайт-ссылка создана!',
    });
    await sendCreatedInviteMessage(chatId, invite);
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
