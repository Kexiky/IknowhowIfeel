import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';

async function loadTsModule(entryPath) {
  const res = await build({
    entryPoints: [entryPath],
    bundle: true,
    format: 'esm',
    platform: 'node',
    write: false,
  });
  const tmpFile = path.join(
    os.tmpdir(),
    `compassion-ts-${path.basename(entryPath, '.ts')}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}.mjs`
  );
  fs.writeFileSync(tmpFile, res.outputFiles[0].text, 'utf8');
  try {
    return await import(pathToFileURL(tmpFile).href);
  } finally {
    fs.unlinkSync(tmpFile);
  }
}

test('scoring.ts: direct, reversed questions, subscales, levels, and validation', async () => {
  const { getLevelLabel, scoreScaleTest } = await loadTsModule('src/utils/scoring.ts');

  // All 3s -> total 3.00, all subscales 3.00
  const allThree = Object.fromEntries(Array.from({ length: 12 }, (_, i) => [i + 1, 3]));
  assert.deepEqual(scoreScaleTest(allThree), {
    totalScore: 3,
    level: 'Средний уровень (норма около 3.0)',
    subscales: { kindness: 3, commonHumanity: 3, mindfulness: 3 },
  });

  // Highest self-compassion: 1-6 = 5, 7-12 = 1 (reversed -> 5)
  const highest = Object.fromEntries(
    Array.from({ length: 12 }, (_, i) => [i + 1, i + 1 <= 6 ? 5 : 1])
  );
  assert.deepEqual(scoreScaleTest(highest), {
    totalScore: 5,
    level: 'Высокий уровень (очень хорошо развито)',
    subscales: { kindness: 5, commonHumanity: 5, mindfulness: 5 },
  });

  // Lowest self-compassion: 1-6 = 1, 7-12 = 5 (reversed -> 1)
  const lowest = Object.fromEntries(
    Array.from({ length: 12 }, (_, i) => [i + 1, i + 1 <= 6 ? 1 : 5])
  );
  assert.deepEqual(scoreScaleTest(lowest), {
    totalScore: 1,
    level: 'Низкий уровень (мало развито)',
    subscales: { kindness: 1, commonHumanity: 1, mindfulness: 1 },
  });

  assert.equal(getLevelLabel(2.49), 'Низкий уровень (мало развито)');
  assert.equal(getLevelLabel(2.5), 'Средний уровень (норма около 3.0)');
  assert.equal(getLevelLabel(3.5), 'Средний уровень (норма около 3.0)');
  assert.equal(getLevelLabel(3.51), 'Высокий уровень (очень хорошо развито)');

  // Missing question throws
  const incomplete = { ...allThree };
  delete incomplete[7];
  assert.throws(() => scoreScaleTest(incomplete), /№7/);
});

test('readingPosition.ts: pickNewerPosition and mergeReadingPositions', async () => {
  const { pickNewerPosition, mergeReadingPositions } = await loadTsModule(
    'src/utils/readingPosition.ts'
  );

  const older = { blockIndex: 1, offsetRatio: 0.2, progress: 10, updatedAt: '2026-01-01T10:00:00.000Z' };
  const newer = { blockIndex: 4, offsetRatio: 0.5, progress: 45, updatedAt: '2026-01-01T11:00:00.000Z' };

  assert.deepEqual(pickNewerPosition(older, newer), newer);
  assert.deepEqual(pickNewerPosition(newer, older), newer);
  assert.deepEqual(pickNewerPosition(null, older), older);
  assert.equal(pickNewerPosition(null, null), null);

  const merged = mergeReadingPositions(
    { ch01: older, ch02: newer },
    { ch01: newer, ch03: older }
  );
  assert.deepEqual(merged, { ch01: newer, ch02: newer, ch03: older });
});

test('date.ts: toLocalDateKey uses local calendar date instead of UTC slice', async () => {
  const { toLocalDateKey } = await loadTsModule('src/utils/date.ts');
  const d = new Date(2026, 11, 24, 0, 30, 0); // local 2026-12-24 00:30
  assert.equal(toLocalDateKey(d), '2026-12-24');
  assert.equal(toLocalDateKey(d.toISOString()), '2026-12-24');
  assert.equal(toLocalDateKey('not-a-date'), '');
});

test('chapters metadata and practiceIndex stay 100% consistent with chapter files', async () => {
  const { CHAPTER_METAS } = await loadTsModule('src/data/chapters/meta.ts');
  const { PRACTICE_INDEX } = await loadTsModule('src/data/chapters/practiceIndex.ts');

  const actualMetas = [];
  const actualPractices = [];
  const seenIds = new Set();

  for (const meta of CHAPTER_METAS) {
    const mod = await loadTsModule(`src/data/chapters/${meta.id}.ts`);
    const ch =
      meta.id === 'intro'
        ? mod.introChapter
        : meta.id === 'epilogue'
        ? mod.epilogueChapter
        : mod[meta.id];

    assert.ok(ch, `Missing chapter export for ${meta.id}`);
    actualMetas.push({
      id: ch.id,
      number: ch.number,
      shortTitle: ch.shortTitle,
      title: ch.title,
      pdfPages: ch.pdfPages,
    });

    const chapterLabel = ch.number !== null ? `Глава ${ch.number}` : ch.shortTitle;
    for (const block of ch.blocks) {
      if (block.type === 'meditation') {
        assert.equal(seenIds.has(block.data.id), false, `Duplicate practice ID: ${block.data.id}`);
        seenIds.add(block.data.id);
        actualPractices.push({
          id: block.data.id,
          title: block.data.title,
          kind: 'meditation',
          chapterId: ch.id,
          chapterLabel,
          defaultMinutes: block.data.defaultMinutes,
          ...(block.data.yinYang ? { yinYang: block.data.yinYang } : {}),
        });
      } else if (block.type === 'informal') {
        assert.equal(seenIds.has(block.data.id), false, `Duplicate practice ID: ${block.data.id}`);
        seenIds.add(block.data.id);
        actualPractices.push({
          id: block.data.id,
          title: block.data.title,
          kind: 'informal',
          chapterId: ch.id,
          chapterLabel,
          defaultMinutes: 5,
          ...(block.data.yinYang ? { yinYang: block.data.yinYang } : {}),
        });
      } else if (block.type === 'exercise') {
        assert.equal(seenIds.has(block.data.id), false, `Duplicate practice ID: ${block.data.id}`);
        seenIds.add(block.data.id);
        actualPractices.push({
          id: block.data.id,
          title: block.data.title,
          kind: 'exercise',
          chapterId: ch.id,
          chapterLabel,
          defaultMinutes: 10,
          ...(block.data.yinYang ? { yinYang: block.data.yinYang } : {}),
        });
      }
    }
  }

  assert.deepEqual(CHAPTER_METAS, actualMetas);
  assert.deepEqual(PRACTICE_INDEX, actualPractices);
});
