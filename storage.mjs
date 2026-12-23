import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { verifyTelegramInitData } from './telegram-auth.mjs';
import { isOwner, isUserAllowed, touchUser } from './access-store.mjs';
import {
  getDefaultState,
  MAX_STATE_BYTES,
  normalizeState,
  sanitizeChapterKey,
} from './tgcloud/lib/state-core.js';
import {
  buildExercisesMarkdownByChapter,
  buildFullMarkdownExport,
  buildJournalMarkdown,
  buildLettersMarkdown,
  buildOverviewMarkdown,
  buildTestsMarkdown,
} from './tgcloud/lib/markdown.js';

export { buildFullMarkdownExport, getDefaultState };

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export function getDataDir() {
  return process.env.DATA_DIR || path.join(__dirname, 'user-data');
}

export const DATA_DIR = getDataDir();

export function isTelegramMode() {
  return Boolean(process.env.BOT_TOKEN);
}

function getInitDataMaxAge() {
  const n = Number(process.env.INIT_DATA_MAX_AGE || 86400);
  return Number.isFinite(n) && n > 0 ? n : 86400;
}

function getUserPaths(userId) {
  const baseDir = getDataDir();
  let rootDir = baseDir;

  if (userId !== undefined && userId !== null && String(userId) !== '') {
    const cleanId = String(userId);
    if (!/^\d+$/.test(cleanId)) {
      throw new Error('Invalid userId');
    }
    rootDir = path.join(baseDir, 'users', cleanId);
  }

  return {
    rootDir,
    statePath: path.join(rootDir, 'state.json'),
    backupsDir: path.join(rootDir, 'backups'),
    markdownDir: path.join(rootDir, 'markdown'),
    exercisesMdDir: path.join(rootDir, 'markdown', 'exercises'),
  };
}

function ensureDirs(paths) {
  for (const dir of [paths.rootDir, paths.backupsDir, paths.markdownDir, paths.exercisesMdDir]) {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }
}

export function loadState(userId = null) {
  const paths = getUserPaths(userId);
  ensureDirs(paths);
  if (!fs.existsSync(paths.statePath)) {
    return getDefaultState();
  }
  try {
    const content = fs.readFileSync(paths.statePath, 'utf8');
    return normalizeState(JSON.parse(content));
  } catch (err) {
    console.error('[storage] Ошибка чтения state.json:', err);
    return getDefaultState();
  }
}

function getTodayKey() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function writeDailyBackup(paths, jsonText) {
  const backupPath = path.join(paths.backupsDir, `state-${getTodayKey()}.json`);
  if (!fs.existsSync(backupPath)) {
    fs.writeFileSync(backupPath, jsonText, 'utf8');
  }
  try {
    const files = fs
      .readdirSync(paths.backupsDir)
      .filter((f) => f.startsWith('state-') && f.endsWith('.json'))
      .sort();
    while (files.length > 14) {
      const oldest = files.shift();
      if (oldest) fs.unlinkSync(path.join(paths.backupsDir, oldest));
    }
  } catch (err) {
    console.error('[storage] Ошибка очистки старых бэкапов:', err);
  }
}

function writeFileAtomic(targetPath, content) {
  const suffix = `${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2, 8)}`;
  const tmpPath = `${targetPath}.${suffix}.tmp`;
  try {
    fs.writeFileSync(tmpPath, content, 'utf8');
    fs.renameSync(tmpPath, targetPath);
  } catch (err) {
    try {
      if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
    } catch {
      // ignore cleanup error
    }
    throw err;
  }
}

function generateMarkdownFiles(paths, state) {
  ensureDirs(paths);
  fs.writeFileSync(path.join(paths.markdownDir, 'overview.md'), buildOverviewMarkdown(state), 'utf8');
  fs.writeFileSync(path.join(paths.markdownDir, 'journal.md'), buildJournalMarkdown(state), 'utf8');
  fs.writeFileSync(path.join(paths.markdownDir, 'tests.md'), buildTestsMarkdown(state), 'utf8');
  fs.writeFileSync(path.join(paths.markdownDir, 'letters.md'), buildLettersMarkdown(state), 'utf8');

  const docs = buildExercisesMarkdownByChapter(state);
  const resolvedExercisesDir = path.resolve(paths.exercisesMdDir);
  const safeDocs = new Map();

  for (const [chKey, content] of docs.entries()) {
    const safeKey = sanitizeChapterKey(chKey);
    const targetPath = path.resolve(resolvedExercisesDir, `${safeKey}.md`);
    if (!targetPath.startsWith(resolvedExercisesDir + path.sep)) {
      continue;
    }
    safeDocs.set(safeKey, { targetPath, content });
  }

  for (const file of fs.readdirSync(resolvedExercisesDir)) {
    if (!file.endsWith('.md')) continue;
    const chKey = file.replace(/\.md$/, '');
    if (!safeDocs.has(chKey)) {
      const targetPath = path.resolve(resolvedExercisesDir, file);
      if (targetPath.startsWith(resolvedExercisesDir + path.sep)) {
        fs.unlinkSync(targetPath);
      }
    }
  }

  for (const { targetPath, content } of safeDocs.values()) {
    fs.writeFileSync(targetPath, content, 'utf8');
  }
}

export function saveState(incoming, userId = null) {
  const paths = getUserPaths(userId);
  ensureDirs(paths);
  const normalized = normalizeState(incoming);
  normalized.updatedAt = new Date().toISOString();
  const jsonText = JSON.stringify(normalized, null, 2);

  writeFileAtomic(paths.statePath, jsonText);
  writeDailyBackup(paths, jsonText);
  generateMarkdownFiles(paths, normalized);

  return normalized;
}

// Простой in-memory rate limiter на PUT /api/state (60 запросов в минуту на пользователя)
const putBuckets = new Map();
function checkPutRateLimit(key) {
  const now = Date.now();
  const windowMs = 60 * 1000;
  const maxReqs = 60;

  if (putBuckets.size > 500) {
    for (const [k, timestamps] of putBuckets.entries()) {
      const fresh = timestamps.filter((ts) => now - ts < windowMs);
      if (fresh.length === 0) {
        putBuckets.delete(k);
      } else {
        putBuckets.set(k, fresh);
      }
    }
  }

  const arr = (putBuckets.get(key) || []).filter((ts) => now - ts < windowMs);
  if (arr.length >= maxReqs) {
    putBuckets.set(key, arr);
    return false;
  }
  arr.push(now);
  putBuckets.set(key, arr);
  return true;
}

function sendJson(res, status, payload) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(payload));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_STATE_BYTES) {
        reject(new Error('Payload too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

export async function handleApiRequest(req, res) {
  const url = (req.url || '').split('?')[0];
  const method = (req.method || 'GET').toUpperCase();
  const tgMode = isTelegramMode();

  try {
    if (url === '/health' && method === 'GET') {
      sendJson(res, 200, { ok: true, mode: tgMode ? 'telegram' : 'local' });
      return;
    }

    let user = null;
    let userId = null;

    if (tgMode) {
      const initDataHeader = req.headers['x-telegram-init-data'];
      const rawInitData = Array.isArray(initDataHeader) ? initDataHeader[0] : initDataHeader || '';
      user = verifyTelegramInitData(rawInitData, process.env.BOT_TOKEN, getInitDataMaxAge());
      if (!user) {
        sendJson(res, 401, {
          error: 'unauthorized',
          message: 'Откройте рабочую тетрадь через Telegram-бота.',
        });
        return;
      }
      if (!isUserAllowed(user.id)) {
        sendJson(res, 403, {
          error: 'forbidden',
          message: 'Доступ к рабочей тетради открыт только по приглашению (инвайт-ссылке).',
        });
        return;
      }
      userId = user.id;
      touchUser(user);
    }

    if (url === '/api/state' && method === 'GET') {
      const state = loadState(userId);
      sendJson(res, 200, {
        state,
        mode: tgMode ? 'telegram' : 'local',
        user,
        isOwner: user ? isOwner(user.id) : false,
        dataDir: tgMode ? null : getDataDir(),
      });
      return;
    }

    if (url === '/api/state' && method === 'PUT') {
      const limitKey = userId !== null ? `u:${userId}` : 'local';
      if (!checkPutRateLimit(limitKey)) {
        sendJson(res, 429, { error: 'rate_limit', message: 'Слишком частые сохранения, подождите немного.' });
        return;
      }
      const body = await readBody(req);
      const parsed = JSON.parse(body);
      const saved = saveState(parsed, userId);
      sendJson(res, 200, {
        ok: true,
        savedAt: saved.updatedAt,
        dataDir: tgMode ? null : getDataDir(),
      });
      return;
    }

    if (url === '/api/export/markdown' && method === 'GET') {
      const state = loadState(userId);
      const md = buildFullMarkdownExport(state);
      res.statusCode = 200;
      res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="compassion-workbook-export.md"');
      res.setHeader('Cache-Control', 'no-store');
      res.end(md);
      return;
    }

    sendJson(res, 404, { error: 'Not found' });
  } catch (err) {
    console.error('[api] Ошибка:', err);
    sendJson(res, 500, { error: err instanceof Error ? err.message : 'Internal error' });
  }
}
