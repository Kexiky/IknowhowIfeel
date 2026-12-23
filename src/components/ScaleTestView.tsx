import React, { useMemo, useState } from 'react';
import { MessageCircle, RotateCcw, Trash2 } from 'lucide-react';
import { SCALE_LABELS, SCALE_QUESTIONS } from '../data/scaleTest';
import type { TestAttempt } from '../types/app';
import { copyToClipboard, formatTestPrompt } from '../utils/chatExport';
import { createTestAttempt } from '../utils/scoring';

interface ScaleTestViewProps {
  mode: 'local' | 'telegram';
  attempts: TestAttempt[];
  onSaveAttempt: (attempt: TestAttempt) => void;
  onDeleteAttempt: (id: string) => void;
  onToast: (msg: string) => void;
}

const DynamicsChart: React.FC<{ attempts: TestAttempt[] }> = ({ attempts }) => {
  if (attempts.length < 2) return null;
  const sorted = [...attempts].sort((a, b) => (a.date < b.date ? -1 : 1));
  const w = 620;
  const h = 210;
  const padL = 38;
  const padR = 20;
  const padT = 20;
  const padB = 34;

  const xPos = (i: number) =>
    padL + (i / (sorted.length - 1)) * (w - padL - padR);
  const yPos = (val: number) =>
    padT + ((5 - val) / 4) * (h - padT - padB);

  const linePath = sorted
    .map((a, i) => `${i === 0 ? 'M' : 'L'} ${xPos(i).toFixed(1)} ${yPos(a.totalScore).toFixed(1)}`)
    .join(' ');

  return (
    <div style={{ overflowX: 'auto', marginTop: 14 }}>
      <svg viewBox={`0 0 ${w} ${h}`} width="100%" style={{ maxWidth: w }}>
        {[1, 2, 3, 4, 5].map((tick) => (
          <g key={tick}>
            <line
              x1={padL}
              y1={yPos(tick)}
              x2={w - padR}
              y2={yPos(tick)}
              stroke="var(--border)"
              strokeDasharray={tick === 3 ? '4 4' : undefined}
            />
            <text x={padL - 10} y={yPos(tick) + 4} textAnchor="end" fontSize="11" fill="var(--text-soft)">
              {tick}
            </text>
          </g>
        ))}
        <path d={linePath} fill="none" stroke="var(--sage)" strokeWidth="2.5" strokeLinejoin="round" />
        {sorted.map((a, i) => (
          <g key={a.id}>
            <circle cx={xPos(i)} cy={yPos(a.totalScore)} r="5" fill="var(--sage)" />
            <text x={xPos(i)} y={yPos(a.totalScore) - 10} textAnchor="middle" fontSize="11" fontWeight="600" fill="var(--text)">
              {a.totalScore.toFixed(2)}
            </text>
            <text x={xPos(i)} y={h - 10} textAnchor="middle" fontSize="10.5" fill="var(--text-muted)">
              {new Date(a.date).toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit' })}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
};

export const ScaleTestView: React.FC<ScaleTestViewProps> = ({
  mode,
  attempts,
  onSaveAttempt,
  onDeleteAttempt,
  onToast,
}) => {
  const [answers, setAnswers] = useState<Record<number, number>>({});

  const sortedHistory = useMemo(
    () => [...attempts].sort((a, b) => (a.date < b.date ? 1 : -1)),
    [attempts]
  );
  const latestResult = sortedHistory[0] ?? null;

  const answeredCount = Object.keys(answers).length;
  const allAnswered = answeredCount === SCALE_QUESTIONS.length;

  const handleSubmit = () => {
    if (!allAnswered) return;
    const attempt = createTestAttempt(answers);
    onSaveAttempt(attempt);
    setAnswers({});
    onToast(mode === 'telegram' ? 'Результат сохранён' : 'Результат сохранён на диск');
  };

  return (
    <div className="content-container">
      <h1 className="page-title">Шкала самосострадания</h1>
      <p className="page-subtitle">
        Адаптированная сокращённая версия теста из главы 3 (стр. 24–25). Оцените каждое утверждение от 1 («Почти никогда») до 5 («Почти всегда»). Для вопросов 7–12 обратная шкала пересчитывается автоматически.
      </p>

      {latestResult && (
        <div className="card" style={{ marginBottom: 22 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
            <div>
              <span className="badge badge-sage">Последний результат · {new Date(latestResult.date).toLocaleDateString('ru-RU')}</span>
              <div style={{ fontFamily: 'var(--font-serif)', fontSize: 38, fontWeight: 600, marginTop: 8 }}>
                {latestResult.totalScore.toFixed(2)}{' '}
                <span style={{ fontSize: 17, color: 'var(--text-muted)', fontWeight: 400 }}>/ 5.00</span>
              </div>
              <div style={{ fontSize: 15, color: 'var(--text-muted)', marginTop: 2 }}>{latestResult.level}</div>
            </div>
            <button
              className="btn btn-secondary btn-sm"
              onClick={async () => {
                const ok = await copyToClipboard(formatTestPrompt(latestResult, mode === 'local'));
                onToast(ok ? 'Результат скопирован для обсуждения в чате' : 'Не удалось скопировать');
              }}
            >
              <MessageCircle size={14} /> Обсудить в чате
            </button>
          </div>

          <div className="dash-grid" style={{ marginTop: 18, gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))' }}>
            {[
              { label: 'Доброта к себе', val: latestResult.subscales.kindness, color: 'var(--sage)' },
              { label: 'Человеческая общность', val: latestResult.subscales.commonHumanity, color: 'var(--slate)' },
              { label: 'Осознанность', val: latestResult.subscales.mindfulness, color: 'var(--terracotta)' },
            ].map((s) => (
              <div key={s.label} className="card-soft" style={{ padding: '12px 14px' }}>
                <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>{s.label}</div>
                <div style={{ fontSize: 22, fontWeight: 600, fontFamily: 'var(--font-serif)', margin: '2px 0 8px' }}>
                  {s.val.toFixed(2)}
                </div>
                <div style={{ height: 6, borderRadius: 99, background: 'var(--border)', overflow: 'hidden' }}>
                  <div style={{ width: `${(s.val / 5) * 100}%`, height: '100%', background: s.color }} />
                </div>
              </div>
            ))}
          </div>

          <div className="callout callout-info" style={{ marginTop: 16, marginBottom: 0 }}>
            <strong>Пища для размышлений:</strong> если ваш средний балл ниже, чем вам бы хотелось, не беспокойтесь. Хорошая новость: самосострадание — это навык, которому можно научиться. Средний результат теста — около 3.0.
          </div>

          <DynamicsChart attempts={attempts} />
        </div>
      )}

      <div className="card" style={{ marginBottom: 22 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, flexWrap: 'wrap', gap: 8 }}>
          <h2 style={{ fontFamily: 'var(--font-serif)', fontSize: 22, margin: 0 }}>
            {attempts.length > 0 ? 'Пройти тест заново' : 'Ответьте на 12 утверждений'}
          </h2>
          <span className="badge badge-slate">
            Заполнено: {answeredCount} / {SCALE_QUESTIONS.length}
          </span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {SCALE_QUESTIONS.map((q) => (
            <div key={q.id} className="card-soft" style={{ padding: '14px 16px' }}>
              <div style={{ fontSize: 15, lineHeight: 1.5, marginBottom: 10 }}>
                <strong>{q.id}.</strong> {q.text}{' '}
                {q.reversed && (
                  <span className="badge badge-ochre" style={{ marginLeft: 6, fontSize: 11 }}>
                    обратный подсчёт
                  </span>
                )}
              </div>
              <div className="chip-group">
                {SCALE_LABELS.map((opt) => {
                  const selected = answers[q.id] === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      className={`chip ${selected ? 'selected' : ''}`}
                      onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: opt.value }))}
                    >
                      <strong>{opt.value}</strong> — {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        <div style={{ marginTop: 20, display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button className="btn btn-primary" disabled={!allAnswered} onClick={handleSubmit}>
            Рассчитать и сохранить результат
          </button>
          {answeredCount > 0 && (
            <button className="btn btn-ghost" onClick={() => setAnswers({})}>
              <RotateCcw size={14} /> Сбросить ответы
            </button>
          )}
        </div>
      </div>

      {sortedHistory.length > 0 && (
        <div className="card">
          <h2 style={{ fontFamily: 'var(--font-serif)', fontSize: 20, margin: '0 0 12px' }}>
            История прохождений ({sortedHistory.length})
          </h2>
          <div className="data-table-wrap" style={{ margin: 0 }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Дата</th>
                  <th>Общий балл</th>
                  <th>Доброта</th>
                  <th>Общность</th>
                  <th>Осознанность</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {sortedHistory.map((t) => (
                  <tr key={t.id}>
                    <td>{new Date(t.date).toLocaleString('ru-RU')}</td>
                    <td><strong>{t.totalScore.toFixed(2)}</strong></td>
                    <td>{t.subscales.kindness.toFixed(2)}</td>
                    <td>{t.subscales.commonHumanity.toFixed(2)}</td>
                    <td>{t.subscales.mindfulness.toFixed(2)}</td>
                    <td style={{ textAlign: 'right' }}>
                      <button
                        className="btn btn-ghost btn-sm"
                        onClick={() => onDeleteAttempt(t.id)}
                        title="Удалить"
                        aria-label="Удалить результат"
                      >
                        <Trash2 size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
