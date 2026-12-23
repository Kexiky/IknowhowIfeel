import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { verifyTelegramInitData } from '../telegram-auth.mjs';
import {
  formatTzOffset,
  isReminderDue,
  parseTimeLocal,
  parseTzOffset,
} from '../tgcloud/lib/reminders-core.js';
import {
  getDefaultState,
  normalizeState,
  sanitizeChapterKey,
} from '../tgcloud/lib/state-core.js';
import {
  buildExercisesMarkdownByChapter,
  buildFullMarkdownExport,
} from '../tgcloud/lib/markdown.js';
import { saveState } from '../storage.mjs';

function signInitData(fields, botToken) {
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(fields)) {
    params.set(k, v);
  }
  const pairs = [...params.entries()].sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
  const dataCheckString = pairs.map(([k, v]) => `${k}=${v}`).join('\n');
  const secretKey = crypto.createHmac('sha256', 'WebAppData').update(botToken).digest();
  const hash = crypto.createHmac('sha256', secretKey).update(dataCheckString).digest('hex');
  params.set('hash', hash);
  return params.toString();
}

test('telegram-auth: valid signature succeeds', () => {
  const token = '123456:TEST-TOKEN';
  const nowSec = Math.floor(Date.now() / 1000);
  const raw = signInitData(
    {
      auth_date: String(nowSec),
      user: JSON.stringify({ id: 42, first_name: 'Alice', username: 'alice' }),
    },
    token
  );
  const user = verifyTelegramInitData(raw, token, 3600);
  assert.deepEqual(user, {
    id: 42,
    first_name: 'Alice',
    last_name: '',
    username: 'alice',
    language_code: '',
  });
});

test('telegram-auth: rejects tampered hash, expired, future, and invalid user', () => {
  const token = '123456:TEST-TOKEN';
  const nowSec = Math.floor(Date.now() / 1000);

  const valid = signInitData(
    {
      auth_date: String(nowSec),
      user: JSON.stringify({ id: 42, first_name: 'Alice' }),
    },
    token
  );
  assert.equal(verifyTelegramInitData(valid, 'WRONG:TOKEN', 3600), null);
  assert.equal(verifyTelegramInitData(valid.replace('Alice', 'Bob'), token, 3600), null);

  const expired = signInitData(
    {
      auth_date: String(nowSec - 7200),
      user: JSON.stringify({ id: 42 }),
    },
    token
  );
  assert.equal(verifyTelegramInitData(expired, token, 3600), null);

  const future = signInitData(
    {
      auth_date: String(nowSec + 600),
      user: JSON.stringify({ id: 42 }),
    },
    token
  );
  assert.equal(verifyTelegramInitData(future, token, 3600), null);

  const badUser = signInitData(
    {
      auth_date: String(nowSec),
      user: JSON.stringify({ id: -5 }),
    },
    token
  );
  assert.equal(verifyTelegramInitData(badUser, token, 3600), null);
});

test('reminders-core: parse and format helpers', () => {
  assert.equal(parseTimeLocal('9:05'), '09:05');
  assert.equal(parseTimeLocal('23:59'), '23:59');
  assert.equal(parseTimeLocal('24:00'), null);
  assert.equal(parseTimeLocal('12:60'), null);

  assert.equal(parseTzOffset('+3'), 180);
  assert.equal(parseTzOffset('UTC-5'), -300);
  assert.equal(parseTzOffset('gmt+5:30'), 330);
  assert.equal(parseTzOffset('+15'), null);

  assert.equal(formatTzOffset(180), 'UTC+3');
  assert.equal(formatTzOffset(-300), 'UTC-5');
  assert.equal(formatTzOffset(330), 'UTC+5:30');
});

test('reminders-core: isReminderDue handles regular window and duplicate guard', () => {
  const tz = 180; // UTC+3
  // 2026-06-15 20:15 UTC+3 == 2026-06-15 17:15 UTC
  const at2015 = Date.UTC(2026, 5, 15, 17, 15);
  const rem = { enabled: true, timeLocal: '20:00', tzOffsetMin: tz, lastSentDate: '' };

  assert.deepEqual(isReminderDue(rem, at2015), { due: true, dateStr: '2026-06-15' });
  assert.deepEqual(isReminderDue({ ...rem, lastSentDate: '2026-06-15' }, at2015), {
    due: false,
    dateStr: '2026-06-15',
  });
  // Before target time
  assert.equal(isReminderDue(rem, Date.UTC(2026, 5, 15, 16, 45)).due, false);
  // After 45m window
  assert.equal(isReminderDue(rem, Date.UTC(2026, 5, 15, 17, 45)).due, false);
});

test('reminders-core: isReminderDue handles midnight rollover for 23:46-23:59', () => {
  const tz = 0; // UTC
  for (const timeLocal of ['23:46', '23:50', '23:59']) {
    const rem = { enabled: true, timeLocal, tzOffsetMin: tz, lastSentDate: '' };
    // At 23:45 on June 15 -> not yet due
    assert.equal(isReminderDue(rem, Date.UTC(2026, 5, 15, 23, 45)).due, false);
    // At 00:00 on June 16 -> due for June 15
    assert.deepEqual(isReminderDue(rem, Date.UTC(2026, 5, 16, 0, 0)), {
      due: true,
      dateStr: '2026-06-15',
    });
    // At 00:15 on June 16 after already sent for June 15 -> no duplicate
    assert.deepEqual(
      isReminderDue({ ...rem, lastSentDate: '2026-06-15' }, Date.UTC(2026, 5, 16, 0, 15)),
      { due: false, dateStr: '2026-06-15' }
    );
  }
});

test('state-core and markdown: sanitizeChapterKey and normalizeState', () => {
  assert.equal(sanitizeChapterKey('ch04'), 'ch04');
  assert.equal(sanitizeChapterKey('intro'), 'intro');
  assert.equal(sanitizeChapterKey('../../../etc/passwd'), 'other');
  assert.equal(sanitizeChapterKey('ch01/../../other'), 'other');
  assert.equal(sanitizeChapterKey(''), 'other');

  const normalized = normalizeState({
    completedChapters: ['intro', '', 123, 'ch01'],
    journal: [{ id: '1' }, null, 'bad'],
    exercises: {
      ok: [{ chapterId: 'ch01' }, null],
      bad: 'not-an-array',
    },
    anchors: {
      favoriteTouches: ['a', 42],
      personalPhrases: ['b', null],
      compassionateLetters: [{ id: 'l1' }, false],
    },
  });

  assert.deepEqual(normalized.completedChapters, ['intro', 'ch01']);
  assert.equal(normalized.journal.length, 1);
  assert.equal(Object.keys(normalized.exercises).length, 1);
  assert.deepEqual(normalized.anchors.favoriteTouches, ['a']);
  assert.deepEqual(normalized.anchors.personalPhrases, ['b']);
  assert.equal(normalized.anchors.compassionateLetters.length, 1);

  const md = buildFullMarkdownExport(getDefaultState());
  assert.match(md, /из 26/);

  const exDocs = buildExercisesMarkdownByChapter({
    exercises: {
      'bad-ex': [{ chapterId: '../../../escape', exerciseTitle: 'Evil', answers: { q: 'x' } }],
    },
  });
  assert.deepEqual([...exDocs.keys()], ['other']);
});

test('storage.mjs: blocks path traversal in chapterId and writes atomically', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'compassion-test-'));
  const prevDataDir = process.env.DATA_DIR;
  process.env.DATA_DIR = tmpDir;
  try {
    const saved = saveState({
      completedChapters: ['intro'],
      exercises: {
        ex1: [
          {
            id: 'att-1',
            chapterId: '../../escape',
            exerciseTitle: 'Traversal test',
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            answers: { q1: 'hello' },
            promptLabels: { q1: 'Question' },
          },
        ],
      },
    });
    assert.ok(saved.updatedAt);
    assert.equal(fs.existsSync(path.join(tmpDir, 'escape.md')), false);
    assert.equal(fs.existsSync(path.join(tmpDir, 'markdown', 'escape.md')), false);
    assert.equal(fs.existsSync(path.join(tmpDir, 'markdown', 'exercises', 'other.md')), true);
    assert.equal(fs.existsSync(path.join(tmpDir, 'state.json')), true);
    const leftoverTmps = fs.readdirSync(tmpDir).filter((f) => f.endsWith('.tmp'));
    assert.deepEqual(leftoverTmps, []);
  } finally {
    if (prevDataDir === undefined) delete process.env.DATA_DIR;
    else process.env.DATA_DIR = prevDataDir;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
