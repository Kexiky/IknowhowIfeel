import { SCALE_QUESTIONS } from '../data/scaleTest';
import type { TestAttempt, TestSubscales } from '../types/app';

export function getLevelLabel(score: number): string {
  if (score < 2.5) return 'Низкий уровень (мало развито)';
  if (score <= 3.5) return 'Средний уровень (норма около 3.0)';
  return 'Высокий уровень (очень хорошо развито)';
}

export function scoreScaleTest(rawAnswers: Record<number, number>): {
  totalScore: number;
  level: string;
  subscales: TestSubscales;
} {
  let total = 0;
  const sums = { kindness: 0, commonHumanity: 0, mindfulness: 0 };
  const counts = { kindness: 0, commonHumanity: 0, mindfulness: 0 };

  for (const q of SCALE_QUESTIONS) {
    const raw = rawAnswers[q.id];
    if (typeof raw !== 'number' || raw < 1 || raw > 5) {
      throw new Error(`Не заполнен вопрос №${q.id}`);
    }
    const adjusted = q.reversed ? 6 - raw : raw;
    total += adjusted;
    sums[q.subscale] += adjusted;
    counts[q.subscale] += 1;
  }

  const totalScore = Math.round((total / SCALE_QUESTIONS.length) * 100) / 100;
  const subscales: TestSubscales = {
    kindness: Math.round((sums.kindness / counts.kindness) * 100) / 100,
    commonHumanity: Math.round((sums.commonHumanity / counts.commonHumanity) * 100) / 100,
    mindfulness: Math.round((sums.mindfulness / counts.mindfulness) * 100) / 100,
  };

  return {
    totalScore,
    level: getLevelLabel(totalScore),
    subscales,
  };
}

export function createTestAttempt(rawAnswers: Record<number, number>): TestAttempt {
  const result = scoreScaleTest(rawAnswers);
  return {
    id: `test-${Date.now()}`,
    date: new Date().toISOString(),
    rawAnswers: { ...rawAnswers },
    totalScore: result.totalScore,
    level: result.level,
    subscales: result.subscales,
  };
}
