import { api, InputFile } from 'sdk';
import {
  createInvite,
  isOwner,
  isUserAllowed,
  redeemInvite,
  revokeUser,
  touchUser,
} from '../lib/access.js';
import {
  buildAppButtons,
  ensureBotCommands,
  escapeHtml,
  formatUserLabel,
  notifyOwners,
  sendInvitesList,
  sendUsersList,
  setUserMenuButton,
} from '../lib/bot-ui.js';
import { BOT_USERNAME, WEBAPP_URL } from '../lib/config.js';
import { buildFullMarkdownExport, utf8ToBytes } from '../lib/markdown.js';
import {
  buildReminderMenu,
  disableReminder,
  getReminder,
  parseTimeLocal,
  parseTzOffset,
  setReminder,
} from '../lib/reminders.js';
import { loadUserState } from '../lib/state.js';

export default async function (msg) {
  if (!msg || !msg.from || !msg.chat) return;
  const chatId = msg.chat.id;
  const user = msg.from;
  const userId = user.id;
  const text = (msg.text || '').trim();

  // Игнорируем не-личные чаты
  if (msg.chat.type !== 'private') return;

  try {
    await ensureBotCommands(false);
  } catch (err) {
    console.warn('[bot] ensureBotCommands:', err?.description || err?.message || err);
  }

  const parts = text.split(/\s+/);
  const cmdRaw = (parts[0] || '').toLowerCase();
  const cmd = cmdRaw.split('@')[0];
  const args = parts.slice(1);

  if (cmd === '/start') {
    if (isOwner(userId)) {
      try {
        await ensureBotCommands(true);
      } catch (err) {
        console.warn('[bot] ensureBotCommands(owner):', err?.description || err?.message || err);
      }
    }

    const startParam = args[0] || '';
    if (startParam.startsWith('inv_')) {
      const code = startParam.slice(4);
      if (await isUserAllowed(userId)) {
        await touchUser(user);
        await setUserMenuButton(chatId, true);
        await api.sendMessage({
          chat_id: chatId,
          text: 'У вас уже есть доступ к рабочей тетради «Осознанное самосострадание». Нажмите кнопку ниже, чтобы продолжить.',
          reply_markup: buildAppButtons(),
        });
        return;
      }

      const res = await redeemInvite(code, user);
      if (res.ok) {
        await setUserMenuButton(chatId, true);
        await api.sendMessage({
          chat_id: chatId,
          text:
            '🌿 Добро пожаловать! Ваш доступ к интерактивной рабочей тетради «Осознанное самосострадание» активирован.\n\n' +
            'Все ваши записи, дневник, ответы и результаты теста хранятся приватно и доступны только вам.',
          reply_markup: buildAppButtons(),
        });
        const label = res.invite.label ? ` (${escapeHtml(res.invite.label)})` : '';
        await notifyOwners(
          `✅ Инвайт активирован${label}: <b>${escapeHtml(formatUserLabel(user))}</b> (<code>${userId}</code>)\n` +
            `Использований: ${res.invite.uses}/${res.invite.maxUses}`
        );
      } else {
        const reasons = {
          not_found: 'Пригласительная ссылка не найдена.',
          revoked: 'Эта пригласительная ссылка была отозвана.',
          expired: 'Срок действия пригласительной ссылки истёк.',
          used_up: 'Эта пригласительная ссылка уже использована.',
          limit_reached: 'Достигнут лимит пользователей бота.',
        };
        await api.sendMessage({
          chat_id: chatId,
          text: `${reasons[res.reason] || 'Ссылка недействительна.'}\nПопросите новую инвайт-ссылку у владельца бота.`,
        });
      }
      return;
    }

    if (await isUserAllowed(userId)) {
      await touchUser(user);
      await setUserMenuButton(chatId, true);
      await api.sendMessage({
        chat_id: chatId,
        text:
          '🌿 Здравствуйте! Это интерактивная рабочая тетрадь «Осознанное самосострадание» (К. Нефф, К. Гермер).\n\n' +
          'Здесь доступны все 24 главы, дневник самосострадания, тест с динамикой, плеер медитаций и SOS-аптечка.',
        reply_markup: buildAppButtons(),
      });
    } else {
      await api.sendMessage({
        chat_id: chatId,
        text:
          '🔒 Доступ к этой рабочей тетради организован по приглашению.\n' +
          'Чтобы получить доступ, перейдите по инвайт-ссылке от владельца бота.',
      });
    }
    return;
  }

  // Все остальные команды требуют доступа
  if (!(await isUserAllowed(userId))) {
    await api.sendMessage({
      chat_id: chatId,
      text: '🔒 Доступ к боту открыт только по приглашению. Перейдите по инвайт-ссылке от владельца.',
    });
    return;
  }

  await touchUser(user);

  if (cmd === '/diary') {
    await api.sendMessage({
      chat_id: chatId,
      text: '✍️ Откройте дневник самосострадания, чтобы бережно записать события дня:',
      reply_markup: WEBAPP_URL
        ? {
            inline_keyboard: [
              [{ text: '✍️ Открыть дневник', web_app: { url: `${WEBAPP_URL}/#journal` } }],
            ],
          }
        : undefined,
    });
    return;
  }

  if (cmd === '/sos') {
    await api.sendMessage({
      chat_id: chatId,
      parse_mode: 'HTML',
      text:
        '🆘 <b>Перерыв на самосострадание</b>\n\n' +
        '1. <b>Осознанность:</b> положите руку на сердце и мягко скажите: «Сейчас мне трудно / больно».\n' +
        '2. <b>Человеческая общность:</b> «Трудности — часть жизни. Я не один(а)».\n' +
        '3. <b>Доброта к себе:</b> «Пусть я буду добр(а) к себе и дам себе то, что мне сейчас нужно».\n\n' +
        'Если нужно больше опор, откройте SOS-аптечку в тетради:',
      reply_markup: WEBAPP_URL
        ? {
            inline_keyboard: [
              [{ text: '🆘 Открыть SOS-аптечку', web_app: { url: `${WEBAPP_URL}/#sos` } }],
            ],
          }
        : undefined,
    });
    return;
  }

  if (cmd === '/remind') {
    const arg0 = (args[0] || '').toLowerCase();
    if (!arg0) {
      const rem = await getReminder(userId);
      const menu = buildReminderMenu(rem);
      await api.sendMessage({ chat_id: chatId, ...menu });
      return;
    }

    if (arg0 === 'off' || arg0 === 'выкл' || arg0 === 'stop') {
      const rem = await disableReminder(userId);
      const menu = buildReminderMenu(rem);
      await api.sendMessage({ chat_id: chatId, ...menu });
      return;
    }

    if (arg0 === 'tz') {
      const tz = parseTzOffset(args[1]);
      if (tz === null) {
        await api.sendMessage({
          chat_id: chatId,
          text: 'Использование: /remind tz +3 (или -5, +5:30).',
        });
        return;
      }
      const rem = await setReminder(userId, { tzOffsetMin: tz });
      const menu = buildReminderMenu(rem);
      await api.sendMessage({ chat_id: chatId, ...menu });
      return;
    }

    const parsedTime = parseTimeLocal(arg0);
    if (parsedTime) {
      const rem = await setReminder(userId, { enabled: true, timeLocal: parsedTime });
      const menu = buildReminderMenu(rem);
      await api.sendMessage({ chat_id: chatId, ...menu });
      return;
    }

    await api.sendMessage({
      chat_id: chatId,
      parse_mode: 'HTML',
      text:
        'Примеры команды:\n' +
        '• <code>/remind</code> — открыть меню напоминаний\n' +
        '• <code>/remind 20:00</code> — включить на 20:00\n' +
        '• <code>/remind tz +3</code> — задать часовой пояс\n' +
        '• <code>/remind off</code> — выключить',
    });
    return;
  }

  if (cmd === '/backup') {
    const state = await loadUserState(userId);
    const md = buildFullMarkdownExport(state);
    const dateTag = new Date().toISOString().slice(0, 10);
    const doc = new InputFile(utf8ToBytes(md), `compassion-workbook-${dateTag}.md`, {
      type: 'text/markdown; charset=utf-8',
    });
    await api.sendDocument({
      chat_id: chatId,
      document: doc,
      caption: 'Ваши записи из рабочей тетради «Осознанное самосострадание» в формате Markdown.',
    });
    return;
  }

  if (cmd === '/help') {
    let help =
      '<b>Команды рабочей тетради:</b>\n' +
      '/start — открыть тетрадь\n' +
      '/diary — быстро открыть дневник\n' +
      '/sos — 3 шага поддержки и SOS-аптечка\n' +
      '/remind — мягкие ежедневные напоминания\n' +
      '/backup — скачать все ваши записи (Markdown)\n';
    if (isOwner(userId)) {
      help +=
        '\n<b>Управление доступом (владелец):</b>\n' +
        '/invite [метка] — одноразовый инвайт на 7 дней\n' +
        '/invite multi &lt;N&gt; [метка] — инвайт на N человек (до 50)\n' +
        '/invites — список активных инвайтов и отзыв\n' +
        '/users — пользователи с доступом и отзыв\n' +
        '/revoke &lt;user_id&gt; — отозвать доступ пользователя';
    }
    await api.sendMessage({ chat_id: chatId, text: help, parse_mode: 'HTML' });
    return;
  }

  // Админ-команды
  if (!isOwner(userId)) {
    await api.sendMessage({
      chat_id: chatId,
      text: 'Нажмите кнопку ниже, чтобы открыть рабочую тетрадь, или отправьте /help.',
      reply_markup: buildAppButtons(),
    });
    return;
  }

  if (cmd === '/invite') {
    let maxUses = 1;
    let label = '';
    if (args[0] && args[0].toLowerCase() === 'multi') {
      const n = Number(args[1]);
      if (!Number.isInteger(n) || n < 2 || n > 50) {
        await api.sendMessage({
          chat_id: chatId,
          text: 'Использование: /invite multi <число 2..50> [метка]',
        });
        return;
      }
      maxUses = n;
      label = args.slice(2).join(' ');
    } else {
      label = args.join(' ');
    }

    const invite = await createInvite({ createdBy: userId, maxUses, label, expiresInDays: 7 });
    const link = BOT_USERNAME
      ? `https://t.me/${BOT_USERNAME}?start=inv_${invite.code}`
      : `inv_${invite.code}`;
    const exp = new Date(invite.expiresAt).toLocaleDateString('ru-RU');
    await api.sendMessage({
      chat_id: chatId,
      parse_mode: 'HTML',
      disable_web_page_preview: true,
      text:
        `🔗 <b>Инвайт-ссылка создана</b>\n` +
        (invite.label ? `Метка: <i>${escapeHtml(invite.label)}</i>\n` : '') +
        `Лимит использований: <b>${invite.maxUses}</b> · действует до <b>${exp}</b>\n\n` +
        `${link}`,
    });
    return;
  }

  if (cmd === '/invites') {
    await sendInvitesList(chatId);
    return;
  }

  if (cmd === '/users') {
    await sendUsersList(chatId);
    return;
  }

  if (cmd === '/revoke') {
    const targetId = Number(args[0]);
    if (!Number.isInteger(targetId) || targetId <= 0) {
      await api.sendMessage({ chat_id: chatId, text: 'Использование: /revoke <telegram_user_id>' });
      return;
    }
    const res = await revokeUser(targetId);
    if (!res.ok) {
      await api.sendMessage({
        chat_id: chatId,
        text:
          res.reason === 'is_owner'
            ? 'Нельзя отозвать доступ владельца.'
            : 'Пользователь не найден или уже отозван.',
      });
      return;
    }
    await setUserMenuButton(targetId, false);
    await api.sendMessage({
      chat_id: chatId,
      text: `Доступ пользователя ${formatUserLabel(res.user)} (${targetId}) отозван.`,
    });
  }
}
