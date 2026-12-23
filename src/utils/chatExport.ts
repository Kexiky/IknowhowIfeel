import type { CompassionateLetter, ExerciseAttempt, JournalEntry, TestAttempt } from '../types/app';

export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.select();
    try {
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch {
      document.body.removeChild(ta);
      return false;
    }
  }
}

export function formatExercisePrompt(
  chapterTitle: string,
  chapterId: string,
  attempt: ExerciseAttempt,
  includeLocalPath = true
): string {
  const lines = [
    `Я выполнил(а) упражнение «${attempt.exerciseTitle}» из рабочей тетради «Осознанное самосострадание» (${chapterTitle}).`,
  ];
  if (includeLocalPath) {
    lines.push(`Локальный файл: user-data/markdown/exercises/${chapterId}.md`);
  }
  lines.push('');
  if (attempt.selectedOptions && attempt.selectedOptions.length > 0) {
    lines.push('Отмеченные пункты:');
    attempt.selectedOptions.forEach((o) => lines.push(`- ${o}`));
    lines.push('');
  }
  for (const [k, v] of Object.entries(attempt.answers)) {
    if (!v.trim()) continue;
    lines.push(`**${attempt.promptLabels[k] || k}**`);
    lines.push(v.trim());
    lines.push('');
  }
  if (attempt.reflection?.trim()) {
    lines.push('**Мои размышления:**');
    lines.push(attempt.reflection.trim());
    lines.push('');
  }
  lines.push('Помоги, пожалуйста, бережно разобрать мои ответы и задай 1–2 поддерживающих вопроса для рефлексии (без оценки и давления).');
  return lines.join('\n');
}

export function formatJournalPrompt(entry: JournalEntry, includeLocalPath = true): string {
  const lines = [
    `Хочу обсудить запись из «Дневника самосострадания» (${new Date(entry.date).toLocaleDateString('ru-RU')}): «${entry.title || 'Без названия'}».`,
  ];
  if (includeLocalPath) {
    lines.push('Локальный файл: user-data/markdown/journal.md');
  }
  lines.push('');
  if (entry.emotions.length > 0) lines.push(`Эмоции: ${entry.emotions.join(', ')}`);
  if (entry.situation) lines.push(`\n**Ситуация:**\n${entry.situation}`);
  if (entry.mindfulness) lines.push(`\n**Осознанность:**\n${entry.mindfulness}`);
  if (entry.commonHumanity) lines.push(`\n**Человеческая общность:**\n${entry.commonHumanity}`);
  if (entry.selfKindness) lines.push(`\n**Доброта к себе:**\n${entry.selfKindness}`);
  lines.push('\nПоддержи, пожалуйста, и помоги мягко заметить, что ещё может мне сейчас помочь.');
  return lines.join('\n');
}

export function formatTestPrompt(attempt: TestAttempt, includeLocalPath = true): string {
  const lines = [
    `Я прошёл(ла) тест «Шкала самосострадания» (${new Date(attempt.date).toLocaleDateString('ru-RU')}).`,
  ];
  if (includeLocalPath) {
    lines.push(`Локальный файл: user-data/markdown/tests.md`);
  }
  lines.push(
    '',
    `- Общий балл: ${attempt.totalScore.toFixed(2)} / 5.00 (${attempt.level})`,
    `- Доброта к себе: ${attempt.subscales.kindness.toFixed(2)}`,
    `- Человеческая общность: ${attempt.subscales.commonHumanity.toFixed(2)}`,
    `- Осознанность: ${attempt.subscales.mindfulness.toFixed(2)}`,
    '',
    'Помоги, пожалуйста, осмыслить этот результат и подбери 1–2 бережные практики из тетради, с которых можно начать.'
  );
  return lines.join('\n');
}

export function formatLetterPrompt(letter: CompassionateLetter, includeLocalPath = true): string {
  const lines = [
    `Хочу поделиться своим сострадательным письмом себе (глава 11): «${letter.title}».`,
    `Метод: ${letter.method}`,
  ];
  if (includeLocalPath) {
    lines.push('Локальный файл: user-data/markdown/letters.md');
  }
  lines.push('', letter.content, '', 'Откликнись, пожалуйста, тепло и бережно.');
  return lines.join('\n');
}
