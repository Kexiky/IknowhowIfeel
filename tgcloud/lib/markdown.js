import { sanitizeChapterKey, TOTAL_CHAPTERS } from './state-core.js';

export function formatDateRu(iso) {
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

export function buildOverviewMarkdown(state) {
  const lines = [
    '# Осознанное самосострадание — Сводка прогресса',
    '',
    `Обновлено: ${formatDateRu(state.updatedAt)}`,
    '',
    '## Прогресс',
    `- Прочитано разделов: ${state.completedChapters.length} (из ${TOTAL_CHAPTERS})`,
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

export function buildJournalMarkdown(state) {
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

export function buildTestsMarkdown(state) {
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

export function buildLettersMarkdown(state) {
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
    return sanitizeChapterKey(attempt.chapterId);
  }
  const m = /^([a-z0-9_-]+)/i.exec(String(exerciseId || ''));
  return sanitizeChapterKey(m ? m[1] : 'other');
}

export function buildExercisesMarkdownByChapter(state) {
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

export function utf8ToBytes(str) {
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(str);
  }
  const bytes = [];
  for (let i = 0; i < str.length; i += 1) {
    let code = str.charCodeAt(i);
    if (code < 0x80) {
      bytes.push(code);
    } else if (code < 0x800) {
      bytes.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f));
    } else if (code >= 0xd800 && code <= 0xdbff && i + 1 < str.length) {
      const next = str.charCodeAt(i + 1);
      if (next >= 0xdc00 && next <= 0xdfff) {
        code = 0x10000 + (((code & 0x3ff) << 10) | (next & 0x3ff));
        i += 1;
        bytes.push(
          0xf0 | (code >> 18),
          0x80 | ((code >> 12) & 0x3f),
          0x80 | ((code >> 6) & 0x3f),
          0x80 | (code & 0x3f)
        );
      } else {
        bytes.push(0xef, 0xbf, 0xbd);
      }
    } else if (code >= 0xd800 && code <= 0xdfff) {
      bytes.push(0xef, 0xbf, 0xbd);
    } else {
      bytes.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f));
    }
  }
  return new Uint8Array(bytes);
}
