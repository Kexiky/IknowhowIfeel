import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export function getDataDir() {
  return process.env.DATA_DIR || path.join(__dirname, 'user-data');
}

function getAccessPath() {
  return path.join(getDataDir(), 'access.json');
}

export function getOwnerIds() {
  const raw = process.env.OWNER_USER_ID || '';
  return raw
    .split(',')
    .map((s) => Number(s.trim()))
    .filter((n) => Number.isInteger(n) && n > 0);
}

function getMaxUsers() {
  const n = Number(process.env.MAX_USERS || 200);
  return Number.isFinite(n) && n > 0 ? n : 200;
}

function defaultAccessData() {
  return {
    version: 1,
    allowedUsers: {},
    invites: {},
  };
}

function readAccess() {
  const dataDir = getDataDir();
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
  const accessPath = getAccessPath();
  if (!fs.existsSync(accessPath)) {
    return defaultAccessData();
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(accessPath, 'utf8'));
    return {
      version: 1,
      allowedUsers:
        parsed && typeof parsed.allowedUsers === 'object' && parsed.allowedUsers !== null
          ? parsed.allowedUsers
          : {},
      invites:
        parsed && typeof parsed.invites === 'object' && parsed.invites !== null
          ? parsed.invites
          : {},
    };
  } catch (err) {
    console.error('[access-store] Ошибка чтения access.json:', err);
    return defaultAccessData();
  }
}

function writeAccess(data) {
  const dataDir = getDataDir();
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
  const accessPath = getAccessPath();
  const suffix = `${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2, 8)}`;
  const tmpPath = `${accessPath}.${suffix}.tmp`;
  try {
    fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf8');
    fs.renameSync(tmpPath, accessPath);
  } catch (err) {
    try {
      if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
    } catch {
      // ignore cleanup error
    }
    throw err;
  }
}

export function isOwner(userId) {
  const id = Number(userId);
  if (!Number.isInteger(id) || id <= 0) return false;
  return getOwnerIds().includes(id);
}

export function isUserAllowed(userId) {
  const id = Number(userId);
  if (!Number.isInteger(id) || id <= 0) return false;
  if (isOwner(id)) return true;
  const data = readAccess();
  const rec = data.allowedUsers[String(id)];
  return Boolean(rec && !rec.revoked);
}

export function createInvite({ createdBy, maxUses = 1, label = '', expiresInDays = 7 }) {
  const data = readAccess();
  let code = '';
  do {
    code = crypto.randomBytes(9).toString('base64url');
  } while (data.invites[code]);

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
    usedBy: [],
  };

  data.invites[code] = invite;
  writeAccess(data);
  return invite;
}

export function redeemInvite(code, tgUser) {
  const cleanCode = String(code || '').trim();
  if (!cleanCode) return { ok: false, reason: 'invalid' };
  if (!tgUser || !Number.isInteger(tgUser.id) || tgUser.id <= 0) {
    return { ok: false, reason: 'invalid_user' };
  }

  const data = readAccess();
  const invite = data.invites[cleanCode];
  if (!invite) return { ok: false, reason: 'not_found' };
  if (invite.revoked) return { ok: false, reason: 'revoked' };
  if (invite.expiresAt && new Date(invite.expiresAt).getTime() < Date.now()) {
    return { ok: false, reason: 'expired' };
  }
  if (invite.uses >= invite.maxUses) {
    return { ok: false, reason: 'used_up' };
  }

  const activeCount = Object.values(data.allowedUsers).filter((u) => u && !u.revoked).length;
  const uidKey = String(tgUser.id);
  const existing = data.allowedUsers[uidKey];
  if ((!existing || existing.revoked) && activeCount >= getMaxUsers()) {
    return { ok: false, reason: 'limit_reached' };
  }

  const nowIso = new Date().toISOString();
  const userRecord = {
    id: tgUser.id,
    first_name: tgUser.first_name || '',
    last_name: tgUser.last_name || '',
    username: tgUser.username || '',
    invitedBy: invite.createdBy,
    inviteCode: cleanCode,
    inviteLabel: invite.label || '',
    joinedAt: existing?.joinedAt || nowIso,
    lastSeenAt: nowIso,
    revoked: false,
  };

  data.allowedUsers[uidKey] = userRecord;
  invite.uses += 1;
  invite.usedBy.push({
    id: tgUser.id,
    username: tgUser.username || '',
    first_name: tgUser.first_name || '',
    at: nowIso,
  });

  writeAccess(data);
  return { ok: true, invite, user: userRecord };
}

export function listActiveInvites() {
  const data = readAccess();
  const nowMs = Date.now();
  return Object.values(data.invites)
    .filter((inv) => {
      if (!inv || inv.revoked) return false;
      if (inv.expiresAt && new Date(inv.expiresAt).getTime() < nowMs) return false;
      if (inv.uses >= inv.maxUses) return false;
      return true;
    })
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
}

export function revokeInvite(code) {
  const cleanCode = String(code || '').trim();
  const data = readAccess();
  const inv = data.invites[cleanCode];
  if (!inv) return false;
  inv.revoked = true;
  inv.revokedAt = new Date().toISOString();
  writeAccess(data);
  return true;
}

export function listAllowedUsers() {
  const data = readAccess();
  const owners = new Set(getOwnerIds());
  return Object.values(data.allowedUsers)
    .filter((u) => u && !u.revoked)
    .map((u) => ({ ...u, isOwner: owners.has(u.id) }))
    .sort((a, b) => (a.joinedAt < b.joinedAt ? 1 : -1));
}

export function revokeUser(userId) {
  const id = Number(userId);
  if (!Number.isInteger(id) || id <= 0) return { ok: false, reason: 'invalid' };
  if (isOwner(id)) return { ok: false, reason: 'is_owner' };

  const data = readAccess();
  const rec = data.allowedUsers[String(id)];
  if (!rec || rec.revoked) return { ok: false, reason: 'not_found' };

  rec.revoked = true;
  rec.revokedAt = new Date().toISOString();
  writeAccess(data);
  return { ok: true, user: rec };
}

export function touchUser(tgUser) {
  if (!tgUser || !Number.isInteger(tgUser.id) || tgUser.id <= 0) return;
  const data = readAccess();
  const uidKey = String(tgUser.id);
  const existing = data.allowedUsers[uidKey];
  const nowIso = new Date().toISOString();

  if (existing && !existing.revoked) {
    existing.first_name = tgUser.first_name || existing.first_name || '';
    existing.last_name = tgUser.last_name || existing.last_name || '';
    existing.username = tgUser.username || existing.username || '';
    existing.lastSeenAt = nowIso;
    writeAccess(data);
  } else if (isOwner(tgUser.id)) {
    data.allowedUsers[uidKey] = {
      id: tgUser.id,
      first_name: tgUser.first_name || '',
      last_name: tgUser.last_name || '',
      username: tgUser.username || '',
      invitedBy: tgUser.id,
      inviteCode: 'owner',
      inviteLabel: 'Владелец',
      joinedAt: nowIso,
      lastSeenAt: nowIso,
      revoked: false,
    };
    writeAccess(data);
  }
}
