import {
  createInvite,
  getOwnerIds,
  isOwner,
  isUserAllowed,
  listActiveInvites,
  listAllowedUsers,
  redeemInvite,
  revokeInvite,
  revokeUser,
  touchUser,
} from './access-store.mjs';
import { buildFullMarkdownExport, loadState } from './storage.mjs';

const BOT_TOKEN = process.env.BOT_TOKEN || '';
const PUBLIC_WEBAPP_URL = (process.env.PUBLIC_WEBAPP_URL || '').replace(/\/+$/, '');
const API_BASE = `https://api.telegram.org/bot${BOT_TOKEN}`;

let botUsername = '';
let stopRequested = false;

async function tgCall(method, payload = undefined) {
  const res = await fetch(`${API_BASE}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: payload ? JSON.stringify(payload) : undefined,
  });
  const data = await res.json().catch(() => null);
  if (!data || !data.ok) {
    const desc = data?.description || `HTTP ${res.status}`;
    throw new Error(`Telegram API ${method} failed: ${desc}`);
  }
  return data.result;
}

async function tgSendDocument(chatId, filename, contentUtf8, caption = '') {
  const form = new FormData();
  form.append('chat_id', String(chatId));
  if (caption) form.append('caption', caption);
  form.append('document', new Blob([contentUtf8], { type: 'text/markdown; charset=utf-8' }), filename);

  const res = await fetch(`${API_BASE}/sendDocument`, {
    method: 'POST',
    body: form,
  });
  const data = await res.json().catch(() => null);
  if (!data || !data.ok) {
    throw new Error(`Telegram API sendDocument failed: ${data?.description || res.status}`);
  }
  return data.result;
}

function buildAppButtons() {
  if (!PUBLIC_WEBAPP_URL) return undefined;
  return {
    inline_keyboard: [
      [{ text: '📖 Открыть рабочую тетрадь', web_app: { url: PUBLIC_WEBAPP_URL } }],
      [
        { text: '✍️ Дневник', web_app: { url: `${PUBLIC_WEBAPP_URL}/#journal` } },
        { text: '🆘 SOS', web_app: { url: `${PUBLIC_WEBAPP_URL}/#sos` } },
      ],
    ],
  };
}

async function setUserMenuButton(chatId, allowed) {
  try {
    if (allowed && PUBLIC_WEBAPP_URL) {
      await tgCall('setChatMenuButton', {
        chat_id: chatId,
        menu_button: {
          type: 'web_app',
          text: 'Тетрадь',
          web_app: { url: PUBLIC_WEBAPP_URL },
        },
      });
    } else {
      await tgCall('setChatMenuButton', {
        chat_id: chatId,
        menu_button: { type: 'default' },
      });
    }
  } catch (err) {
    console.warn(`[bot] setChatMenuButton(${chatId}):`, err.message);
  }
}

function formatUserLabel(u) {
  const name = [u.first_name, u.last_name].filter(Boolean).join(' ').trim();
  const handle = u.username ? `@${u.username}` : '';
  return [name, handle].filter(Boolean).join(' ') || `ID ${u.id}`;
}

function escapeHtml(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

async function notifyOwners(htmlText) {
  for (const ownerId of getOwnerIds()) {
    try {
      await tgCall('sendMessage', {
        chat_id: ownerId,
        text: htmlText,
        parse_mode: 'HTML',
        disable_web_page_preview: true,
      });
    } catch (err) {
      console.warn(`[bot] notifyOwners(${ownerId}):`, err.message);
    }
  }
}

async function registerCommands() {
  const userCommands = [
    { command: 'start', description: 'Открыть рабочую тетрадь' },
    { command: 'diary', description: 'Дневник самосострадания' },
    { command: 'sos', description: 'Мне сейчас трудно (SOS)' },
    { command: 'backup', description: 'Скачать все мои записи (Markdown)' },
    { command: 'help', description: 'Помощь и список команд' },
  ];

  const ownerCommands = [
    ...userCommands,
    { command: 'invite', description: 'Создать инвайт-ссылку' },
    { command: 'invites', description: 'Активные инвайты' },
    { command: 'users', description: 'Пользователи с доступом' },
    { command: 'revoke', description: 'Отозвать доступ по user_id' },
  ];

  await tgCall('setMyCommands', { commands: userCommands });

  for (const ownerId of getOwnerIds()) {
    try {
      await tgCall('setMyCommands', {
        commands: ownerCommands,
        scope: { type: 'chat', chat_id: ownerId },
      });
      await setUserMenuButton(ownerId, true);
    } catch (err) {
      console.warn(`[bot] Не удалось настроить команды/меню для владельца ${ownerId}:`, err.message);
    }
  }
}

async function sendInvitesList(chatId, messageIdToEdit = null) {
  const invites = listActiveInvites();
  if (invites.length === 0) {
    const text = 'Активных инвайт-ссылок пока нет. Создайте новую командой /invite';
    if (messageIdToEdit) {
      await tgCall('editMessageText', { chat_id: chatId, message_id: messageIdToEdit, text });
    } else {
      await tgCall('sendMessage', { chat_id: chatId, text });
    }
    return;
  }

  const lines = ['<b>Активные инвайт-ссылки:</b>', ''];
  const buttons = [];
  for (const inv of invites.slice(0, 15)) {
    const label = inv.label ? ` (${escapeHtml(inv.label)})` : '';
    const exp = new Date(inv.expiresAt).toLocaleDateString('ru-RU');
    lines.push(
      `• <code>${escapeHtml(inv.code)}</code>${label} — ${inv.uses}/${inv.maxUses}, до ${exp}`
    );
    if (botUsername) {
      lines.push(`  https://t.me/${botUsername}?start=inv_${inv.code}`);
    }
    buttons.push([
      {
        text: `Отозвать ${inv.label || inv.code.slice(0, 6)}`,
        callback_data: `rev_inv:${inv.code}`,
      },
    ]);
  }

  const payload = {
    chat_id: chatId,
    text: lines.join('\n'),
    parse_mode: 'HTML',
    disable_web_page_preview: true,
    reply_markup: { inline_keyboard: buttons },
  };

  if (messageIdToEdit) {
    await tgCall('editMessageText', { ...payload, message_id: messageIdToEdit });
  } else {
    await tgCall('sendMessage', payload);
  }
}

async function sendUsersList(chatId, messageIdToEdit = null) {
  const users = listAllowedUsers();
  if (users.length === 0) {
    const text = 'В списке пока нет приглашённых пользователей.';
    if (messageIdToEdit) {
      await tgCall('editMessageText', { chat_id: chatId, message_id: messageIdToEdit, text });
    } else {
      await tgCall('sendMessage', { chat_id: chatId, text });
    }
    return;
  }

  const lines = [`<b>Пользователи с доступом (${users.length}):</b>`, ''];
  const buttons = [];
  for (const u of users.slice(0, 25)) {
    const tag = u.isOwner ? ' 👑' : '';
    const label = invOrEmpty(u.inviteLabel);
    lines.push(`• ${escapeHtml(formatUserLabel(u))}${tag} — <code>${u.id}</code>${label}`);
    if (!u.isOwner) {
      buttons.push([
        {
          text: `Отозвать: ${u.first_name || u.username || u.id}`,
          callback_data: `rev_usr:${u.id}`,
        },
      ]);
    }
  }

  const payload = {
    chat_id: chatId,
    text: lines.join('\n'),
    parse_mode: 'HTML',
    reply_markup: buttons.length > 0 ? { inline_keyboard: buttons } : undefined,
  };

  if (messageIdToEdit) {
    await tgCall('editMessageText', { ...payload, message_id: messageIdToEdit });
  } else {
    await tgCall('sendMessage', payload);
  }
}

function invOrEmpty(label) {
  return label ? ` · <i>${escapeHtml(label)}</i>` : '';
}

async function handleMessage(msg) {
  if (!msg || !msg.from || !msg.chat) return;
  const chatId = msg.chat.id;
  const user = msg.from;
  const userId = user.id;
  const text = (msg.text || '').trim();

  // Игнорируем не-личные чаты
  if (msg.chat.type !== 'private') return;

  const parts = text.split(/\s+/);
  const cmdRaw = (parts[0] || '').toLowerCase();
  const cmd = cmdRaw.split('@')[0];
  const args = parts.slice(1);

  if (cmd === '/start') {
    const startParam = args[0] || '';
    if (startParam.startsWith('inv_')) {
      const code = startParam.slice(4);
      if (isUserAllowed(userId)) {
        touchUser(user);
        await setUserMenuButton(chatId, true);
        await tgCall('sendMessage', {
          chat_id: chatId,
          text: 'У вас уже есть доступ к рабочей тетради «Осознанное самосострадание». Нажмите кнопку ниже, чтобы продолжить.',
          reply_markup: buildAppButtons(),
        });
        return;
      }

      const res = redeemInvite(code, user);
      if (res.ok) {
        await setUserMenuButton(chatId, true);
        await tgCall('sendMessage', {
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
        await tgCall('sendMessage', {
          chat_id: chatId,
          text: `${reasons[res.reason] || 'Ссылка недействительна.'}\nПопросите новую инвайт-ссылку у владельца бота.`,
        });
      }
      return;
    }

    if (isUserAllowed(userId)) {
      touchUser(user);
      await setUserMenuButton(chatId, true);
      await tgCall('sendMessage', {
        chat_id: chatId,
        text:
          '🌿 Здравствуйте! Это интерактивная рабочая тетрадь «Осознанное самосострадание» (К. Нефф, К. Гермер).\n\n' +
          'Здесь доступны все 24 главы, дневник самосострадания, тест с динамикой, плеер медитаций и SOS-аптечка.',
        reply_markup: buildAppButtons(),
      });
    } else {
      await tgCall('sendMessage', {
        chat_id: chatId,
        text:
          '🔒 Доступ к этой рабочей тетради организован по приглашению.\n' +
          'Чтобы получить доступ, перейдите по инвайт-ссылке от владельца бота.',
      });
    }
    return;
  }

  // Все остальные команды требуют доступа
  if (!isUserAllowed(userId)) {
    await tgCall('sendMessage', {
      chat_id: chatId,
      text: '🔒 Доступ к боту открыт только по приглашению. Перейдите по инвайт-ссылке от владельца.',
    });
    return;
  }

  touchUser(user);

  if (cmd === '/diary') {
    await tgCall('sendMessage', {
      chat_id: chatId,
      text: '✍️ Откройте дневник самосострадания, чтобы бережно записать события дня:',
      reply_markup: PUBLIC_WEBAPP_URL
        ? {
            inline_keyboard: [
              [{ text: '✍️ Открыть дневник', web_app: { url: `${PUBLIC_WEBAPP_URL}/#journal` } }],
            ],
          }
        : undefined,
    });
    return;
  }

  if (cmd === '/sos') {
    await tgCall('sendMessage', {
      chat_id: chatId,
      parse_mode: 'HTML',
      text:
        '🆘 <b>Перерыв на самосострадание</b>\n\n' +
        '1. <b>Осознанность:</b> положите руку на сердце и мягко скажите: «Сейчас мне трудно / больно».\n' +
        '2. <b>Человеческая общность:</b> «Трудности — часть жизни. Я не один(а)».\n' +
        '3. <b>Доброта к себе:</b> «Пусть я буду добр(а) к себе и дам себе то, что мне сейчас нужно».\n\n' +
        'Если нужно больше опор, откройте SOS-аптечку в тетради:',
      reply_markup: PUBLIC_WEBAPP_URL
        ? {
            inline_keyboard: [
              [{ text: '🆘 Открыть SOS-аптечку', web_app: { url: `${PUBLIC_WEBAPP_URL}/#sos` } }],
            ],
          }
        : undefined,
    });
    return;
  }

  if (cmd === '/backup') {
    const state = loadState(userId);
    const md = buildFullMarkdownExport(state);
    const dateTag = new Date().toISOString().slice(0, 10);
    await tgSendDocument(
      chatId,
      `compassion-workbook-${dateTag}.md`,
      md,
      'Ваши записи из рабочей тетради «Осознанное самосострадание» в формате Markdown.'
    );
    return;
  }

  if (cmd === '/help') {
    let help =
      '<b>Команды рабочей тетради:</b>\n' +
      '/start — открыть тетрадь\n' +
      '/diary — быстро открыть дневник\n' +
      '/sos — 3 шага поддержки и SOS-аптечка\n' +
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
    await tgCall('sendMessage', { chat_id: chatId, text: help, parse_mode: 'HTML' });
    return;
  }

  // Админ-команды
  if (!isOwner(userId)) {
    await tgCall('sendMessage', {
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
        await tgCall('sendMessage', {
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

    const invite = createInvite({ createdBy: userId, maxUses, label, expiresInDays: 7 });
    const link = botUsername
      ? `https://t.me/${botUsername}?start=inv_${invite.code}`
      : `inv_${invite.code}`;
    const exp = new Date(invite.expiresAt).toLocaleDateString('ru-RU');
    await tgCall('sendMessage', {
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
      await tgCall('sendMessage', { chat_id: chatId, text: 'Использование: /revoke <telegram_user_id>' });
      return;
    }
    const res = revokeUser(targetId);
    if (!res.ok) {
      await tgCall('sendMessage', {
        chat_id: chatId,
        text: res.reason === 'is_owner' ? 'Нельзя отозвать доступ владельца.' : 'Пользователь не найден или уже отозван.',
      });
      return;
    }
    await setUserMenuButton(targetId, false);
    await tgCall('sendMessage', {
      chat_id: chatId,
      text: `Доступ пользователя ${formatUserLabel(res.user)} (${targetId}) отозван.`,
    });
    return;
  }
}

async function handleCallbackQuery(cb) {
  if (!cb || !cb.from || !cb.message) return;
  const userId = cb.from.id;
  const chatId = cb.message.chat.id;
  const messageId = cb.message.message_id;
  const data = String(cb.data || '');

  if (!isOwner(userId)) {
    await tgCall('answerCallbackQuery', {
      callback_query_id: cb.id,
      text: 'Доступно только владельцу',
      show_alert: true,
    });
    return;
  }

  if (data.startsWith('rev_inv:')) {
    const code = data.slice('rev_inv:'.length);
    const ok = revokeInvite(code);
    await tgCall('answerCallbackQuery', {
      callback_query_id: cb.id,
      text: ok ? 'Инвайт отозван' : 'Инвайт не найден',
    });
    await sendInvitesList(chatId, messageId);
    return;
  }

  if (data.startsWith('rev_usr:')) {
    const targetId = Number(data.slice('rev_usr:'.length));
    const res = revokeUser(targetId);
    if (res.ok) {
      await setUserMenuButton(targetId, false);
    }
    await tgCall('answerCallbackQuery', {
      callback_query_id: cb.id,
      text: res.ok ? 'Доступ отозван' : 'Не удалось отозвать',
    });
    await sendUsersList(chatId, messageId);
    return;
  }

  await tgCall('answerCallbackQuery', { callback_query_id: cb.id });
}

export async function startTelegramBot() {
  if (!BOT_TOKEN) return null;
  stopRequested = false;

  // Убираем возможный webhook, чтобы не было 409 Conflict
  try {
    await tgCall('deleteWebhook', { drop_pending_updates: false });
  } catch (err) {
    console.warn('[bot] deleteWebhook warning:', err.message);
  }

  const me = await tgCall('getMe');
  botUsername = me.username || '';
  console.log(`  Telegram-бот подключён: @${botUsername} (${me.first_name})`);

  await registerCommands();

  let offset = 0;
  const pollLoop = async () => {
    while (!stopRequested) {
      try {
        const updates = await tgCall('getUpdates', {
          offset,
          timeout: 25,
          allowed_updates: ['message', 'callback_query'],
        });
        for (const upd of updates || []) {
          offset = upd.update_id + 1;
          try {
            if (upd.message) {
              await handleMessage(upd.message);
            } else if (upd.callback_query) {
              await handleCallbackQuery(upd.callback_query);
            }
          } catch (innerErr) {
            console.error('[bot] Ошибка обработки update:', innerErr);
          }
        }
      } catch (err) {
        if (stopRequested) break;
        console.error('[bot] Ошибка polling:', err.message);
        await new Promise((r) => setTimeout(r, 3000));
      }
    }
  };

  const loopPromise = pollLoop();

  return {
    username: botUsername,
    stop: async () => {
      stopRequested = true;
      await Promise.race([loopPromise, new Promise((r) => setTimeout(r, 1000))]);
    },
  };
}
