import { db } from 'sdk';
import { and, desc, eq, lt, sql } from 'sdk/db';
import { allowedUsers, invites, reminders } from '../schema.js';
import { MAX_USERS, OWNER_USER_IDS } from './config.js';

const CODE_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

function generateInviteCode(length = 12) {
  const bytes = new Uint8Array(length);
  if (typeof globalThis.crypto?.getRandomValues === 'function') {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  let out = '';
  for (let i = 0; i < length; i += 1) {
    out += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  }
  return out;
}

export function getOwnerIds() {
  return [...OWNER_USER_IDS];
}

export function isOwner(userId) {
  const id = Number(userId);
  if (!Number.isInteger(id) || id <= 0) return false;
  return OWNER_USER_IDS.includes(id);
}

export async function isUserAllowed(userId) {
  const id = Number(userId);
  if (!Number.isInteger(id) || id <= 0) return false;
  if (isOwner(id)) return true;
  const row = await db.select().from(allowedUsers).where(eq(allowedUsers.userId, id)).get();
  return Boolean(row && !row.revoked);
}

export async function touchUser(tgUser) {
  if (!tgUser || !Number.isInteger(tgUser.id) || tgUser.id <= 0) return;
  const id = Number(tgUser.id);
  const existing = await db.select().from(allowedUsers).where(eq(allowedUsers.userId, id)).get();
  const nowIso = new Date().toISOString();

  if (existing && !existing.revoked) {
    await db
      .update(allowedUsers)
      .set({
        firstName: tgUser.first_name || existing.firstName || '',
        lastName: tgUser.last_name || existing.lastName || '',
        username: tgUser.username || existing.username || '',
        lastSeenAt: nowIso,
      })
      .where(eq(allowedUsers.userId, id))
      .run();
  } else if (isOwner(id)) {
    await db
      .insert(allowedUsers)
      .values({
        userId: id,
        firstName: tgUser.first_name || '',
        lastName: tgUser.last_name || '',
        username: tgUser.username || '',
        invitedBy: id,
        inviteCode: 'owner',
        inviteLabel: 'Владелец',
        joinedAt: existing?.joinedAt || nowIso,
        lastSeenAt: nowIso,
        revoked: false,
        revokedAt: null,
      })
      .onConflictDoUpdate({
        target: allowedUsers.userId,
        set: {
          firstName: tgUser.first_name || existing?.firstName || '',
          lastName: tgUser.last_name || existing?.lastName || '',
          username: tgUser.username || existing?.username || '',
          lastSeenAt: nowIso,
          revoked: false,
          revokedAt: null,
        },
      })
      .run();
  }
}

export async function createInvite({ createdBy, maxUses = 1, label = '', expiresInDays = 7 }) {
  let code = '';
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const candidate = generateInviteCode(12);
    const existing = await db.select().from(invites).where(eq(invites.code, candidate)).get();
    if (!existing) {
      code = candidate;
      break;
    }
  }
  if (!code) {
    code = generateInviteCode(16);
  }

  const now = new Date();
  const safeMaxUses = Math.max(1, Math.min(50, Math.floor(Number(maxUses) || 1)));
  const safeDays = Math.max(1, Math.min(365, Number(expiresInDays) || 7));
  const expiresAt = new Date(now.getTime() + safeDays * 86400 * 1000).toISOString();

  const invite = {
    code,
    createdBy: Number(createdBy),
    createdAt: now.toISOString(),
    expiresAt,
    maxUses: safeMaxUses,
    uses: 0,
    label: String(label || '').trim().slice(0, 80),
    revoked: false,
    revokedAt: null,
    usedBy: [],
  };

  await db.insert(invites).values(invite).run();
  return invite;
}

export async function redeemInvite(code, tgUser) {
  const cleanCode = String(code || '').trim();
  if (!cleanCode) return { ok: false, reason: 'invalid' };
  if (!tgUser || !Number.isInteger(tgUser.id) || tgUser.id <= 0) {
    return { ok: false, reason: 'invalid_user' };
  }

  const id = Number(tgUser.id);
  let claimedInvite = null;
  let existing = null;
  let nowIso = '';

  // Оптимистичная блокировка: защищает от двойного списания при одновременных переходах
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const invite = await db.select().from(invites).where(eq(invites.code, cleanCode)).get();
    if (!invite) return { ok: false, reason: 'not_found' };
    if (invite.revoked) return { ok: false, reason: 'revoked' };
    if (invite.expiresAt && new Date(invite.expiresAt).getTime() < Date.now()) {
      return { ok: false, reason: 'expired' };
    }
    if (invite.uses >= invite.maxUses) {
      return { ok: false, reason: 'used_up' };
    }

    existing = await db.select().from(allowedUsers).where(eq(allowedUsers.userId, id)).get();
    if (!existing || existing.revoked) {
      const activeCount = await db.$count(allowedUsers, eq(allowedUsers.revoked, false));
      if (activeCount >= MAX_USERS) {
        return { ok: false, reason: 'limit_reached' };
      }
    }

    nowIso = new Date().toISOString();
    const nextUsedBy = Array.isArray(invite.usedBy) ? [...invite.usedBy] : [];
    nextUsedBy.push({
      id,
      username: tgUser.username || '',
      first_name: tgUser.first_name || '',
      at: nowIso,
    });

    const claimed = await db
      .update(invites)
      .set({
        uses: sql`${invites.uses} + 1`,
        usedBy: nextUsedBy,
      })
      .where(
        and(
          eq(invites.code, cleanCode),
          eq(invites.revoked, false),
          eq(invites.uses, invite.uses),
          lt(invites.uses, invites.maxUses)
        )
      )
      .returning();

    if (Array.isArray(claimed) && claimed.length > 0) {
      claimedInvite = claimed[0];
      break;
    }
  }

  if (!claimedInvite) {
    return { ok: false, reason: 'used_up' };
  }

  const userRecord = {
    userId: id,
    firstName: tgUser.first_name || '',
    lastName: tgUser.last_name || '',
    username: tgUser.username || '',
    invitedBy: claimedInvite.createdBy,
    inviteCode: cleanCode,
    inviteLabel: claimedInvite.label || '',
    joinedAt: existing?.joinedAt || nowIso,
    lastSeenAt: nowIso,
    revoked: false,
    revokedAt: null,
  };

  await db
    .insert(allowedUsers)
    .values(userRecord)
    .onConflictDoUpdate({
      target: allowedUsers.userId,
      set: {
        firstName: userRecord.firstName,
        lastName: userRecord.lastName,
        username: userRecord.username,
        invitedBy: userRecord.invitedBy,
        inviteCode: userRecord.inviteCode,
        inviteLabel: userRecord.inviteLabel,
        joinedAt: userRecord.joinedAt,
        lastSeenAt: userRecord.lastSeenAt,
        revoked: false,
        revokedAt: null,
      },
    })
    .run();

  return {
    ok: true,
    invite: claimedInvite,
    user: {
      id: userRecord.userId,
      first_name: userRecord.firstName,
      last_name: userRecord.lastName,
      username: userRecord.username,
      invitedBy: userRecord.invitedBy,
      inviteCode: userRecord.inviteCode,
      inviteLabel: userRecord.inviteLabel,
      joinedAt: userRecord.joinedAt,
      lastSeenAt: userRecord.lastSeenAt,
      revoked: false,
    },
  };
}

export async function listActiveInvites() {
  const rows = await db
    .select()
    .from(invites)
    .where(eq(invites.revoked, false))
    .orderBy(desc(invites.createdAt))
    .all();

  const nowMs = Date.now();
  return rows.filter((inv) => {
    if (!inv || inv.revoked) return false;
    if (inv.expiresAt && new Date(inv.expiresAt).getTime() < nowMs) return false;
    if (inv.uses >= inv.maxUses) return false;
    return true;
  });
}

export async function revokeInvite(code) {
  const cleanCode = String(code || '').trim();
  if (!cleanCode) return false;
  const inv = await db.select().from(invites).where(eq(invites.code, cleanCode)).get();
  if (!inv) return false;
  await db
    .update(invites)
    .set({ revoked: true, revokedAt: new Date().toISOString() })
    .where(eq(invites.code, cleanCode))
    .run();
  return true;
}

export async function listAllowedUsers() {
  const rows = await db
    .select()
    .from(allowedUsers)
    .where(eq(allowedUsers.revoked, false))
    .orderBy(desc(allowedUsers.joinedAt))
    .all();

  return rows.map((row) => ({
    id: row.userId,
    first_name: row.firstName,
    last_name: row.lastName,
    username: row.username,
    inviteLabel: row.inviteLabel,
    joinedAt: row.joinedAt,
    isOwner: isOwner(row.userId),
  }));
}

export async function revokeUser(userId) {
  const id = Number(userId);
  if (!Number.isInteger(id) || id <= 0) return { ok: false, reason: 'invalid' };
  if (isOwner(id)) return { ok: false, reason: 'is_owner' };

  const row = await db.select().from(allowedUsers).where(eq(allowedUsers.userId, id)).get();
  if (!row || row.revoked) return { ok: false, reason: 'not_found' };

  const nowIso = new Date().toISOString();
  await db
    .update(allowedUsers)
    .set({ revoked: true, revokedAt: nowIso })
    .where(eq(allowedUsers.userId, id))
    .run();

  await db
    .update(reminders)
    .set({ enabled: false, updatedAt: nowIso })
    .where(eq(reminders.userId, id))
    .run();

  return {
    ok: true,
    user: {
      id: row.userId,
      first_name: row.firstName,
      last_name: row.lastName,
      username: row.username,
    },
  };
}
