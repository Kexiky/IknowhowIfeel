import { api, cache } from 'sdk';
import { BOT_USERNAME, OWNER_USER_IDS, WEBAPP_URL } from './config.js';
import { listActiveInvites, listAllowedUsers } from './access.js';

export function escapeHtml(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function formatUserLabel(u) {
  const name = [u.first_name, u.last_name].filter(Boolean).join(' ').trim();
  const handle = u.username ? `@${u.username}` : '';
  return [name, handle].filter(Boolean).join(' ') || `ID ${u.id}`;
}

export function buildInviteShareUrl(inviteUrl) {
  const text = 'Приглашаю в интерактивную рабочую тетрадь «Осознанное самосострадание» 🌿';
  return `https://t.me/share/url?url=${encodeURIComponent(inviteUrl)}&text=${encodeURIComponent(text)}`;
}

export function buildAppButtons(owner = false) {
  if (!WEBAPP_URL) return undefined;
  const rows = [
    [{ text: '📖 Открыть рабочую тетрадь', web_app: { url: WEBAPP_URL } }],
    [
      { text: '✍️ Дневник', web_app: { url: `${WEBAPP_URL}/#journal` } },
      { text: '🆘 SOS', web_app: { url: `${WEBAPP_URL}/#sos` } },
    ],
  ];
  if (owner) {
    rows.push([
      { text: '🔑 Пригласить друга', callback_data: 'adm_quick_inv' },
      { text: '👑 Доступ', web_app: { url: `${WEBAPP_URL}/#admin` } },
    ]);
  }
  return { inline_keyboard: rows };
}

export async function sendCreatedInviteMessage(chatId, invite) {
  const link = BOT_USERNAME
    ? `https://t.me/${BOT_USERNAME}?start=inv_${invite.code}`
    : `inv_${invite.code}`;
  const exp = new Date(invite.expiresAt).toLocaleDateString('ru-RU');
  const reply_markup = BOT_USERNAME
    ? {
        inline_keyboard: [
          [{ text: '📤 Отправить другу', url: buildInviteShareUrl(link) }],
          [{ text: '🗑 Отозвать ссылку', callback_data: `rev_inv:${invite.code}` }],
        ],
      }
    : undefined;

  await api.sendMessage({
    chat_id: chatId,
    parse_mode: 'HTML',
    disable_web_page_preview: true,
    text:
      `🔗 <b>Инвайт-ссылка создана</b>\n` +
      (invite.label ? `Метка: <i>${escapeHtml(invite.label)}</i>\n` : '') +
      `Лимит использований: <b>${invite.maxUses}</b> · действует до <b>${exp}</b>\n\n` +
      `${link}`,
    reply_markup,
  });
}

export async function setUserMenuButton(chatId, allowed) {
  try {
    if (allowed && WEBAPP_URL) {
      await api.setChatMenuButton({
        chat_id: chatId,
        menu_button: {
          type: 'web_app',
          text: 'Тетрадь',
          web_app: { url: WEBAPP_URL },
        },
      });
    } else {
      await api.setChatMenuButton({
        chat_id: chatId,
        menu_button: { type: 'default' },
      });
    }
  } catch (err) {
    console.warn(`[bot] setChatMenuButton(${chatId}):`, err?.description || err?.message || err);
  }
}

export async function notifyOwners(htmlText) {
  for (const ownerId of OWNER_USER_IDS) {
    try {
      await api.sendMessage({
        chat_id: ownerId,
        text: htmlText,
        parse_mode: 'HTML',
        disable_web_page_preview: true,
      });
    } catch (err) {
      console.warn(`[bot] notifyOwners(${ownerId}):`, err?.description || err?.message || err);
    }
  }
}

export async function ensureBotCommands(force = false) {
  const cacheKey = 'bot:commands:v2';
  if (!force) {
    try {
      const cached = await cache.get(cacheKey);
      if (cached) return;
    } catch {
      // ignore cache errors and proceed to set commands
    }
  }

  const userCommands = [
    { command: 'start', description: 'Открыть рабочую тетрадь' },
    { command: 'diary', description: 'Дневник самосострадания' },
    { command: 'sos', description: 'Мне сейчас трудно (SOS)' },
    { command: 'remind', description: 'Мягкие ежедневные напоминания' },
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

  await api.setMyCommands({ commands: userCommands });

  for (const ownerId of OWNER_USER_IDS) {
    try {
      await api.setMyCommands({
        commands: ownerCommands,
        scope: { type: 'chat', chat_id: ownerId },
      });
      await setUserMenuButton(ownerId, true);
    } catch (err) {
      console.warn(
        `[bot] Не удалось настроить команды/меню для владельца ${ownerId}:`,
        err?.description || err?.message || err
      );
    }
  }

  try {
    await cache.set(cacheKey, 1, { ttl: 86400 });
  } catch {
    // ignore cache errors
  }
}

async function safeEditMessage(payload) {
  try {
    await api.editMessageText(payload);
  } catch (err) {
    const desc = String(err?.description || err?.message || '');
    if (err?.code === 400 && /message is not modified/i.test(desc)) {
      return;
    }
    console.warn('[bot] editMessageText:', desc || err);
  }
}

export async function sendInvitesList(chatId, messageIdToEdit = null) {
  const invites = await listActiveInvites();
  if (invites.length === 0) {
    const text = 'Активных инвайт-ссылок пока нет. Создайте новую командой /invite';
    if (messageIdToEdit) {
      await safeEditMessage({ chat_id: chatId, message_id: messageIdToEdit, text });
    } else {
      await api.sendMessage({ chat_id: chatId, text });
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
    if (BOT_USERNAME) {
      lines.push(`  https://t.me/${BOT_USERNAME}?start=inv_${inv.code}`);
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
    await safeEditMessage({ ...payload, message_id: messageIdToEdit });
  } else {
    await api.sendMessage(payload);
  }
}

export async function sendUsersList(chatId, messageIdToEdit = null) {
  const users = await listAllowedUsers();
  if (users.length === 0) {
    const text = 'В списке пока нет приглашённых пользователей.';
    if (messageIdToEdit) {
      await safeEditMessage({ chat_id: chatId, message_id: messageIdToEdit, text });
    } else {
      await api.sendMessage({ chat_id: chatId, text });
    }
    return;
  }

  const lines = [`<b>Пользователи с доступом (${users.length}):</b>`, ''];
  const buttons = [];
  for (const u of users.slice(0, 25)) {
    const tag = u.isOwner ? ' 👑' : '';
    const label = u.inviteLabel ? ` · <i>${escapeHtml(u.inviteLabel)}</i>` : '';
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
    await safeEditMessage({ ...payload, message_id: messageIdToEdit });
  } else {
    await api.sendMessage(payload);
  }
}
