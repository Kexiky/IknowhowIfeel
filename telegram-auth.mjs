import crypto from 'node:crypto';

/**
 * Криптографическая проверка Telegram Mini App initData (HMAC-SHA256).
 * Возвращает объект пользователя { id, first_name, last_name, username, language_code }
 * или null, если подпись/срок действия невалидны.
 */
export function verifyTelegramInitData(initDataRaw, botToken, maxAgeSec = 86400) {
  if (!initDataRaw || typeof initDataRaw !== 'string' || !botToken) {
    return null;
  }

  let params;
  try {
    params = new URLSearchParams(initDataRaw);
  } catch {
    return null;
  }

  const hash = params.get('hash');
  if (!hash || !/^[0-9a-f]{64}$/i.test(hash)) {
    return null;
  }

  const pairs = [];
  for (const [key, value] of params.entries()) {
    if (key === 'hash') continue;
    pairs.push([key, value]);
  }
  pairs.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
  const dataCheckString = pairs.map(([k, v]) => `${k}=${v}`).join('\n');

  const secretKey = crypto.createHmac('sha256', 'WebAppData').update(botToken).digest();
  const expectedHex = crypto.createHmac('sha256', secretKey).update(dataCheckString).digest('hex');

  const hashBuf = Buffer.from(hash.toLowerCase(), 'hex');
  const expectedBuf = Buffer.from(expectedHex.toLowerCase(), 'hex');
  if (hashBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(hashBuf, expectedBuf)) {
    return null;
  }

  const authDateRaw = params.get('auth_date');
  const authDate = Number(authDateRaw);
  if (!Number.isFinite(authDate) || authDate <= 0) {
    return null;
  }

  const nowSec = Math.floor(Date.now() / 1000);
  if (authDate > nowSec + 300) {
    return null;
  }
  if (maxAgeSec > 0 && nowSec - authDate > maxAgeSec) {
    return null;
  }

  const userRaw = params.get('user');
  if (!userRaw) {
    return null;
  }

  let user;
  try {
    user = JSON.parse(userRaw);
  } catch {
    return null;
  }

  if (!user || !Number.isInteger(user.id) || user.id <= 0) {
    return null;
  }

  return {
    id: user.id,
    first_name: typeof user.first_name === 'string' ? user.first_name : '',
    last_name: typeof user.last_name === 'string' ? user.last_name : '',
    username: typeof user.username === 'string' ? user.username : '',
    language_code: typeof user.language_code === 'string' ? user.language_code : '',
  };
}
