import { EndpointError } from 'sdk';
import {
  createInvite,
  isOwner,
  listActiveInvites,
  listAllowedUsers,
  revokeInvite,
  revokeUser,
} from '../lib/access.js';
import { setUserMenuButton } from '../lib/bot-ui.js';
import { BOT_USERNAME } from '../lib/config.js';

export default async function (input, ctx) {
  const user = ctx?.initData?.user;
  if (!user || !user.id) {
    throw new EndpointError('Откройте рабочую тетрадь через Telegram-бота.', {
      code: 'unauthorized',
    });
  }

  if (!isOwner(user.id)) {
    throw new EndpointError('Доступно только владельцу бота.', {
      code: 'forbidden',
    });
  }

  const action = String(input?.action || 'list');

  if (action === 'list') {
    const [invites, users] = await Promise.all([listActiveInvites(), listAllowedUsers()]);
    return { ok: true, botUsername: BOT_USERNAME, invites, users };
  }

  if (action === 'createInvite') {
    const invite = await createInvite({
      createdBy: user.id,
      maxUses: input?.maxUses ?? 1,
      label: input?.label ?? '',
      expiresInDays: input?.expiresInDays ?? 7,
    });
    const inviteUrl = `https://t.me/${BOT_USERNAME}?start=inv_${invite.code}`;
    const [invites, users] = await Promise.all([listActiveInvites(), listAllowedUsers()]);
    return { ok: true, botUsername: BOT_USERNAME, invite, inviteUrl, invites, users };
  }

  if (action === 'revokeInvite') {
    const code = String(input?.code || '').trim();
    if (!code) {
      throw new EndpointError('Не указан код приглашения.', { code: 'invalid_code' });
    }
    await revokeInvite(code);
    const [invites, users] = await Promise.all([listActiveInvites(), listAllowedUsers()]);
    return { ok: true, botUsername: BOT_USERNAME, invites, users };
  }

  if (action === 'revokeUser') {
    const targetUserId = Number(input?.targetUserId);
    if (!Number.isInteger(targetUserId) || targetUserId <= 0) {
      throw new EndpointError('Неверный ID пользователя.', { code: 'invalid_user' });
    }
    const res = await revokeUser(targetUserId);
    if (!res.ok) {
      throw new EndpointError(
        res.reason === 'is_owner'
          ? 'Нельзя отозвать доступ владельца.'
          : 'Пользователь не найден или доступ уже отозван.',
        { code: res.reason }
      );
    }
    await setUserMenuButton(targetUserId, false);
    const [invites, users] = await Promise.all([listActiveInvites(), listAllowedUsers()]);
    return { ok: true, botUsername: BOT_USERNAME, invites, users };
  }

  throw new EndpointError('Неизвестное действие.', { code: 'invalid_action' });
}
