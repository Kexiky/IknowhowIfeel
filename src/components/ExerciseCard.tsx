import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  History,
  MessageCircle,
  Plus,
  RotateCcw,
} from 'lucide-react';
import type { ExerciseDef } from '../data/types';
import type { ExerciseAttempt, UserState } from '../types/app';
import { copyToClipboard, formatExercisePrompt } from '../utils/chatExport';
import { renderRichText } from './RichText';
import { SpecialExercisePanel } from './SpecialExercises';

interface ExerciseCardProps {
  chapterId: string;
  chapterTitle: string;
  exercise: ExerciseDef;
  mode: 'local' | 'telegram';
  state: UserState;
  onSaveAttempt: (exerciseId: string, attempt: ExerciseAttempt) => void;
  onUpdateAnchors: (updater: (anchors: UserState['anchors']) => UserState['anchors']) => void;
  onNavigateTest: () => void;
  onToast: (msg: string) => void;
}

function makeEmptyAttempt(chapterId: string, exercise: ExerciseDef): ExerciseAttempt {
  const now = new Date().toISOString();
  const promptLabels: Record<string, string> = {};
  const answers: Record<string, string> = {};
  for (const p of exercise.prompts) {
    promptLabels[p.id] = p.label;
    answers[p.id] = '';
  }
  return {
    id: `att-${Date.now()}`,
    chapterId,
    exerciseTitle: exercise.title,
    createdAt: now,
    updatedAt: now,
    answers,
    promptLabels,
    selectedOptions: [],
    reflection: '',
  };
}

export const ExerciseCard: React.FC<ExerciseCardProps> = ({
  chapterId,
  chapterTitle,
  exercise,
  mode,
  state,
  onSaveAttempt,
  onUpdateAnchors,
  onNavigateTest,
  onToast,
}) => {
  const attempts = state.exercises[exercise.id] || [];
  const sorted = [...attempts].sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1));

  const [draft, setDraft] = useState<ExerciseAttempt>(() => sorted[0] || makeEmptyAttempt(chapterId, exercise));
  const [fftOpen, setFftOpen] = useState(false);
  const hasLocalEditRef = useRef(false);
  const prevExerciseKeyRef = useRef(`${chapterId}:${exercise.id}`);

  useEffect(() => {
    const key = `${chapterId}:${exercise.id}`;
    if (prevExerciseKeyRef.current !== key) {
      prevExerciseKeyRef.current = key;
      hasLocalEditRef.current = false;
    }

    if (hasLocalEditRef.current) return;

    const list = [...(state.exercises[exercise.id] || [])].sort((a, b) =>
      a.updatedAt < b.updatedAt ? 1 : -1
    );
    if (list.length === 0) {
      setDraft(makeEmptyAttempt(chapterId, exercise));
    } else {
      setDraft(list[0]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exercise.id, chapterId, state.exercises]);

  const commit = (next: ExerciseAttempt) => {
    hasLocalEditRef.current = true;
    const stamped = { ...next, updatedAt: new Date().toISOString() };
    setDraft(stamped);
    onSaveAttempt(exercise.id, stamped);
  };

  const handleAnswerChange = (promptId: string, value: string) => {
    commit({
      ...draft,
      promptLabels: {
        ...draft.promptLabels,
        ...Object.fromEntries(exercise.prompts.map((p) => [p.id, p.label])),
      },
      answers: { ...draft.answers, [promptId]: value },
    });
  };

  const handleToggleOption = (opt: string) => {
    const current = draft.selectedOptions || [];
    const next = current.includes(opt) ? current.filter((x) => x !== opt) : [...current, opt];
    commit({ ...draft, selectedOptions: next });
  };

  const handleNewAttempt = () => {
    hasLocalEditRef.current = true;
    const fresh = makeEmptyAttempt(chapterId, exercise);
    setDraft(fresh);
    onToast('Открыта новая пустая запись для повторного прохождения');
  };

  const handleSelectAttempt = (att: ExerciseAttempt) => {
    hasLocalEditRef.current = true;
    setDraft(att);
  };

  const handleDiscuss = async () => {
    const text = formatExercisePrompt(chapterTitle, chapterId, draft, mode === 'local');
    const ok = await copyToClipboard(text);
    onToast(ok ? 'Скопировано для обсуждения в чате' : 'Не удалось скопировать');
  };

  const isSpecialOnly =
    exercise.specialType === 'scale-test' ||
    exercise.specialType === 'compassionate-letter' ||
    exercise.specialType === 'vow';

  return (
    <div className="practice-card exercise" id={exercise.id}>
      <div className="practice-card-header">
        <div>
          <span className="badge badge-sage">Упражнение</span>
          <h3 className="practice-card-title">{exercise.title}</h3>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {!isSpecialOnly && sorted.length > 0 && (
            <button className="btn btn-secondary btn-sm" onClick={handleNewAttempt} title="Создать новую версию ответов">
              <Plus size={14} /> Пройти заново
            </button>
          )}
          {!isSpecialOnly && (
            <button className="btn btn-ghost btn-sm" onClick={handleDiscuss}>
              <MessageCircle size={14} /> Обсудить в чате
            </button>
          )}
        </div>
      </div>

      {exercise.safetyNote && (
        <div className="callout callout-safety" style={{ marginTop: 8 }}>
          <div className="callout-title">Бережно к себе</div>
          {exercise.safetyNote}
        </div>
      )}

      <div style={{ fontSize: 15, lineHeight: 1.65, color: 'var(--text-muted)', marginBottom: 16 }}>
        {exercise.intro.map((line, i) => (
          <p key={i} style={{ margin: '0 0 10px' }}>
            {renderRichText(line)}
          </p>
        ))}
      </div>

      {!isSpecialOnly && sorted.length > 1 && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 14 }}>
          <span style={{ fontSize: 12.5, color: 'var(--text-muted)', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
            <History size={13} /> История ({sorted.length}):
          </span>
          {sorted.map((att, idx) => (
            <button
              key={att.id}
              className={`chip ${draft.id === att.id ? 'selected' : ''}`}
              onClick={() => handleSelectAttempt(att)}
            >
              {idx === 0 ? 'Последняя · ' : ''}
              {new Date(att.updatedAt).toLocaleDateString('ru-RU')}
            </button>
          ))}
        </div>
      )}

      {exercise.specialType && (
        <SpecialExercisePanel
          specialType={exercise.specialType}
          exercise={exercise}
          mode={mode}
          state={state}
          draft={draft}
          onToggleOption={handleToggleOption}
          onAnswerChange={handleAnswerChange}
          onUpdateAnchors={onUpdateAnchors}
          onNavigateTest={onNavigateTest}
          onToast={onToast}
        />
      )}

      {!isSpecialOnly &&
        exercise.specialType !== 'stress-matrix' &&
        exercise.specialType !== 'gratitude-5-5' &&
        exercise.specialType !== 'appreciate-5' &&
        exercise.specialType !== 'phrases-builder' && (
          <>
            {exercise.options &&
              exercise.specialType !== 'touches' &&
              exercise.specialType !== 'core-beliefs' && (
                <div className="field">
                  <div className="chip-group">
                    {exercise.options.map((opt) => {
                      const active = (draft.selectedOptions || []).includes(opt);
                      return (
                        <button
                          key={opt}
                          type="button"
                          className={`chip ${active ? 'selected' : ''}`}
                          onClick={() => handleToggleOption(opt)}
                        >
                          {active && <Check size={13} />}
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

            {exercise.prompts.map((p) => (
              <div className="field" key={p.id}>
                <label className="field-label" htmlFor={`${exercise.id}-${p.id}`}>
                  {p.label}
                </label>
                {p.hint && <div className="field-hint">{p.hint}</div>}
                <textarea
                  id={`${exercise.id}-${p.id}`}
                  className="textarea"
                  rows={p.rows || 3}
                  placeholder={p.placeholder || 'Запишите свои мысли здесь… (сохраняется автоматически)'}
                  value={draft.answers[p.id] || ''}
                  onChange={(e) => handleAnswerChange(p.id, e.target.value)}
                />
              </div>
            ))}
          </>
        )}

      {exercise.foodForThought && exercise.foodForThought.length > 0 && (
        <div className="fft-box">
          <button className="fft-toggle" onClick={() => setFftOpen((v) => !v)}>
            {fftOpen ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
            Пища для размышлений
          </button>
          {fftOpen && (
            <div className="fft-content">
              {exercise.foodForThought.map((p, i) => (
                <p key={i} style={{ margin: '0 0 10px' }}>
                  {renderRichText(p)}
                </p>
              ))}
              {!isSpecialOnly && (
                <div className="field" style={{ marginTop: 14, marginBottom: 0 }}>
                  <label className="field-label" htmlFor={`${exercise.id}-reflection`}>
                    Мои заметки после прочтения:
                  </label>
                  <textarea
                    id={`${exercise.id}-reflection`}
                    className="textarea"
                    rows={2}
                    placeholder="Что отозвалось или удивило?"
                    value={draft.reflection || ''}
                    onChange={(e) => commit({ ...draft, reflection: e.target.value })}
                  />
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {!isSpecialOnly && sorted.length > 0 && (
        <div style={{ marginTop: 10, fontSize: 12, color: 'var(--text-soft)', display: 'flex', alignItems: 'center', gap: 6 }}>
          <RotateCcw size={12} /> Автосохранение: {new Date(draft.updatedAt).toLocaleString('ru-RU')}
        </div>
      )}
    </div>
  );
};
