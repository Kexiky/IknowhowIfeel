import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { verifyTelegramInitData } from './telegram-auth.mjs';
import { isOwner, isUserAllowed, touchUser } from './access-store.mjs';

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

export function getDefaultState() {
  return {
    version: 1,
    completedChapters: [],
    lastVisitedChapterId: 'intro',
    lastActiveView: 'dashboard',
    readingPositions: {},
    exercises: {},
    journal: [],
    testAttempts: [],
    practiceLogs: [],
    anchors: {
      favoriteTouches: [],
      customTouches: [],
      personalPhrases: [],
      vow: '',
      compassionateLetters: [],
      dailyMindfulActivity: '',
    },
    settings: {
      theme: 'light',
      fontSize: 'md',
      dailyGoalMinutes: 30,
      soundEnabled: true,
    },
    updatedAt: null,
  };
}

function ensureDirs(paths) {
  for (const dir of [paths.rootDir, paths.backupsDir, paths.markdownDir, paths.exercisesMdDir]) {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }
}

function normalizeReadingPositions(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out = {};
  for (const [key, val] of Object.entries(raw)) {
    if (!key || typeof key !== 'string' || !val || typeof val !== 'object') continue;
    const blockIndex = Math.max(0, Math.floor(Number(val.blockIndex) || 0));
    const offsetRaw = Number(val.offsetRatio);
    const offsetRatio = Number.isFinite(offsetRaw) ? Math.max(0, Math.min(1, offsetRaw)) : 0;
    const progressRaw = Number(val.progress);
    const progress = Number.isFinite(progressRaw) ? Math.max(0, Math.min(100, Math.round(progressRaw))) : 0;
    const updatedAt = typeof val.updatedAt === 'string' ? val.updatedAt : '';
    if (!updatedAt) continue;
    out[key] = { blockIndex, offsetRatio, progress, updatedAt };
  }
  return out;
}

function normalizeState(raw) {
  const def = getDefaultState();
  if (!raw || typeof raw !== 'object') return def;
  return {
    version: 1,
    completedChapters: Array.isArray(raw.completedChapters) ? raw.completedChapters : [],
    lastVisitedChapterId: typeof raw.lastVisitedChapterId === 'string' ? raw.lastVisitedChapterId : 'intro',
    lastActiveView: raw.lastActiveView === 'chapter' ? 'chapter' : 'dashboard',
    readingPositions: normalizeReadingPositions(raw.readingPositions),
    exercises: raw.exercises && typeof raw.exercises === 'object' ? raw.exercises : {},
    journal: Array.isArray(raw.journal) ? raw.journal : [],
    testAttempts: Array.isArray(raw.testAttempts) ? raw.testAttempts : [],
    practiceLogs: Array.isArray(raw.practiceLogs) ? raw.practiceLogs : [],
    anchors: {
      favoriteTouches: Array.isArray(raw.anchors?.favoriteTouches) ? raw.anchors.favoriteTouches : [],
      customTouches: Array.isArray(raw.anchors?.customTouches) ? raw.anchors.customTouches : [],
      personalPhrases: Array.isArray(raw.anchors?.personalPhrases) ? raw.anchors.personalPhrases : [],
      vow: typeof raw.anchors?.vow === 'string' ? raw.anchors.vow : '',
      compassionateLetters: Array.isArray(raw.anchors?.compassionateLetters) ? raw.anchors.compassionateLetters : [],
      dailyMindfulActivity: typeof raw.anchors?.dailyMindfulActivity === 'string' ? raw.anchors.dailyMindfulActivity : '',
    },
    settings: {
      theme: raw.settings?.theme === 'dark' ? 'dark' : 'light',
      fontSize: ['sm', 'md', 'lg'].includes(raw.settings?.fontSize) ? raw.settings.fontSize : 'md',
      dailyGoalMinutes:
        typeof raw.settings?.dailyGoalMinutes === 'number' && raw.settings.dailyGoalMinutes > 0
          ? raw.settings.dailyGoalMinutes
          : 30,
      soundEnabled: typeof raw.settings?.soundEnabled === 'boolean' ? raw.settings.soundEnabled : true,
    },
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : null,
  };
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

function formatDateRu(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('ru-RU', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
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

function buildOverviewMarkdown(state) {
  const lines = [
    '# Осознанное самосострадание — Сводка прогресса',
    '',
    `Обновлено: ${formatDateRu(state.updatedAt)}`,
    '',
    '## Прогресс',
    `- Прочитано разделов: ${state.completedChapters.length} (из 26)`,
    `- Последний открытый раздел: \`${state.lastVisitedChapterId}\``,
    `- Записей в дневнике: ${state.journal.length}`,
    `- Прохождений «Шкалы самосострадания»: ${state.testAttempts.length}`,
    `- Сохранённых практик: ${state.practiceLogs.length}`,
    `- Целевая норма практики в день: ${state.settings.dailyGoalMinutes} мин.`,
    '',
  ];

  if (state.testAttempts.length > 0) {
    const sorted = [...state.testAttempts].sort((a, b) => (a.date < b.date ? 1 : -1));
    const latest = sorted[0];
    lines.push('## Последний результат «Шкалы самосострадания»');
    lines.push(`- Дата: ${formatDateRu(latest.date)}`);
    lines.push(`- Общий балл: **${Number(latest.totalScore).toFixed(2)} / 5.00** (${latest.level || ''})`);
    if (latest.subscales) {
      lines.push(`  - Доброта к себе: ${Number(latest.subscales.kindness).toFixed(2)}`);
      lines.push(`  - Человеческая общность: ${Number(latest.subscales.commonHumanity).toFixed(2)}`);
      lines.push(`  - Осознанность: ${Number(latest.subscales.mindfulness).toFixed(2)}`);
    }
    lines.push('');
  }

  lines.push('## Мои опоры');
  lines.push('');
  lines.push('### Клятва (глава 14)');
  lines.push(state.anchors.vow ? `> ${state.anchors.vow}` : '_Пока не записана_');
  lines.push('');

  lines.push('### Фразы любящей доброты (глава 10)');
  if (state.anchors.personalPhrases.length > 0) {
    for (const p of state.anchors.personalPhrases) {
      lines.push(`- ${p}`);
    }
  } else {
    lines.push('_Пока не добавлены_');
  }
  lines.push('');

  lines.push('### Успокаивающие прикосновения (глава 4)');
  const touches = [...state.anchors.favoriteTouches, ...state.anchors.customTouches];
  if (touches.length > 0) {
    for (const t of touches) {
      lines.push(`- ${t}`);
    }
  } else {
    lines.push('_Пока не выбраны_');
  }
  lines.push('');

  if (state.anchors.dailyMindfulActivity) {
    lines.push('### Привычное занятие для осознанности (глава 6)');
    lines.push(state.anchors.dailyMindfulActivity);
    lines.push('');
  }

  return lines.join('\n');
}

function buildJournalMarkdown(state) {
  const lines = ['# Дневник самосострадания', ''];
  if (state.journal.length === 0) {
    lines.push('_Пока нет ни одной записи._');
    return lines.join('\n');
  }
  const sorted = [...state.journal].sort((a, b) => (a.date < b.date ? 1 : -1));
  for (const entry of sorted) {
    lines.push(`## ${entry.title || 'Запись'} — ${formatDateRu(entry.date)}`);
    if (Array.isArray(entry.emotions) && entry.emotions.length > 0) {
      lines.push(`**Эмоции:** ${entry.emotions.join(', ')}`);
      lines.push('');
    }
    if (entry.situation) {
      lines.push('**Ситуация:**');
      lines.push(entry.situation);
      lines.push('');
    }
    if (entry.mindfulness) {
      lines.push('**Осознанность:**');
      lines.push(entry.mindfulness);
      lines.push('');
    }
    if (entry.commonHumanity) {
      lines.push('**Человеческая общность:**');
      lines.push(entry.commonHumanity);
      lines.push('');
    }
    if (entry.selfKindness) {
      lines.push('**Доброта к себе:**');
      lines.push(entry.selfKindness);
      lines.push('');
    }
    lines.push('---');
    lines.push('');
  }
  return lines.join('\n');
}

function buildTestsMarkdown(state) {
  const lines = ['# История «Шкалы самосострадания»', ''];
  if (state.testAttempts.length === 0) {
    lines.push('_Тест ещё не проходился._');
    return lines.join('\n');
  }
  const sorted = [...state.testAttempts].sort((a, b) => (a.date < b.date ? 1 : -1));
  lines.push('| Дата | Общий балл | Уровень | Доброта к себе | Общность | Осознанность |');
  lines.push('| --- | --- | --- | --- | --- | --- |');
  for (const t of sorted) {
    const k = t.subscales ? Number(t.subscales.kindness).toFixed(2) : '—';
    const c = t.subscales ? Number(t.subscales.commonHumanity).toFixed(2) : '—';
    const m = t.subscales ? Number(t.subscales.mindfulness).toFixed(2) : '—';
    lines.push(
      `| ${formatDateRu(t.date)} | **${Number(t.totalScore).toFixed(2)}** | ${t.level || ''} | ${k} | ${c} | ${m} |`
    );
  }
  lines.push('');
  return lines.join('\n');
}

function buildLettersMarkdown(state) {
  const lines = ['# Сострадательные письма себе (глава 11)', ''];
  const letters = state.anchors.compassionateLetters || [];
  if (letters.length === 0) {
    lines.push('_Пока нет ни одного письма._');
    return lines.join('\n');
  }
  const sorted = [...letters].sort((a, b) => (a.date < b.date ? 1 : -1));
  for (const letter of sorted) {
    lines.push(`## ${letter.title || 'Письмо себе'} — ${formatDateRu(letter.date)}`);
    if (letter.method) {
      lines.push(`*Метод:* ${letter.method}`);
      lines.push('');
    }
    lines.push(letter.content || '');
    lines.push('');
    lines.push('---');
    lines.push('');
  }
  return lines.join('\n');
}

function extractChapterKey(exerciseId, attempt) {
  if (attempt && typeof attempt.chapterId === 'string' && attempt.chapterId.trim()) {
    return attempt.chapterId.trim();
  }
  const m = /^([a-z0-9]+)/i.exec(exerciseId);
  return m ? m[1] : 'other';
}

function buildExercisesMarkdownByChapter(state) {
  const byChapter = new Map();
  for (const [exerciseId, attempts] of Object.entries(state.exercises || {})) {
    if (!Array.isArray(attempts) || attempts.length === 0) continue;
    for (const attempt of attempts) {
      const chKey = extractChapterKey(exerciseId, attempt);
      if (!byChapter.has(chKey)) byChapter.set(chKey, []);
      byChapter.get(chKey).push({ exerciseId, attempt });
    }
  }

  const docs = new Map();
  for (const [chKey, items] of byChapter.entries()) {
    const lines = [`# Упражнения — ${chKey}`, ''];
    const grouped = new Map();
    for (const item of items) {
      if (!grouped.has(item.exerciseId)) grouped.set(item.exerciseId, []);
      grouped.get(item.exerciseId).push(item.attempt);
    }
    for (const [exId, attempts] of grouped.entries()) {
      const title = attempts[0]?.exerciseTitle || exId;
      lines.push(`## ${title}`);
      lines.push('');
      const sorted = [...attempts].sort((a, b) =>
        (a.updatedAt || a.createdAt) < (b.updatedAt || b.createdAt) ? 1 : -1
      );
      sorted.forEach((att, idx) => {
        lines.push(`### Запись ${sorted.length - idx} (${formatDateRu(att.updatedAt || att.createdAt)})`);
        lines.push('');
        if (Array.isArray(att.selectedOptions) && att.selectedOptions.length > 0) {
          lines.push('**Отмеченные пункты:**');
          for (const opt of att.selectedOptions) {
            lines.push(`- ${opt}`);
          }
          lines.push('');
        }
        const answers = att.answers || {};
        for (const [qKey, val] of Object.entries(answers)) {
          if (!val || !String(val).trim()) continue;
          const label = att.promptLabels?.[qKey] || qKey;
          lines.push(`**${label}**`);
          lines.push('');
          lines.push(String(val).trim());
          lines.push('');
        }
        if (att.reflection && String(att.reflection).trim()) {
          lines.push('**Пища для размышлений (мои заметки):**');
          lines.push('');
          lines.push(String(att.reflection).trim());
          lines.push('');
        }
        lines.push('---');
        lines.push('');
      });
    }
    docs.set(chKey, lines.join('\n'));
  }
  return docs;
}

function generateMarkdownFiles(paths, state) {
  ensureDirs(paths);
  fs.writeFileSync(path.join(paths.markdownDir, 'overview.md'), buildOverviewMarkdown(state), 'utf8');
  fs.writeFileSync(path.join(paths.markdownDir, 'journal.md'), buildJournalMarkdown(state), 'utf8');
  fs.writeFileSync(path.join(paths.markdownDir, 'tests.md'), buildTestsMarkdown(state), 'utf8');
  fs.writeFileSync(path.join(paths.markdownDir, 'letters.md'), buildLettersMarkdown(state), 'utf8');

  const docs = buildExercisesMarkdownByChapter(state);

  for (const file of fs.readdirSync(paths.exercisesMdDir)) {
    if (!file.endsWith('.md')) continue;
    const chKey = file.replace(/\.md$/, '');
    if (!docs.has(chKey)) {
      fs.unlinkSync(path.join(paths.exercisesMdDir, file));
    }
  }

  for (const [chKey, content] of docs.entries()) {
    fs.writeFileSync(path.join(paths.exercisesMdDir, `${chKey}.md`), content, 'utf8');
  }
}

export function buildFullMarkdownExport(state) {
  const sections = [
    buildOverviewMarkdown(state),
    '',
    '---',
    '',
    buildTestsMarkdown(state),
    '',
    '---',
    '',
    buildJournalMarkdown(state),
    '',
    '---',
    '',
    buildLettersMarkdown(state),
  ];

  const exDocs = buildExercisesMarkdownByChapter(state);
  const sortedKeys = [...exDocs.keys()].sort();
  for (const k of sortedKeys) {
    sections.push('', '---', '', exDocs.get(k));
  }

  return sections.join('\n');
}

export function saveState(incoming, userId = null) {
  const paths = getUserPaths(userId);
  ensureDirs(paths);
  const normalized = normalizeState(incoming);
  normalized.updatedAt = new Date().toISOString();
  const jsonText = JSON.stringify(normalized, null, 2);

  const tmpPath = `${paths.statePath}.tmp`;
  fs.writeFileSync(tmpPath, jsonText, 'utf8');
  fs.renameSync(tmpPath, paths.statePath);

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
    const maxSize = 3 * 1024 * 1024; // 3 MB
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > maxSize) {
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
