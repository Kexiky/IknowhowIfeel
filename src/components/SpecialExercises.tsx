import React, { useState } from 'react';
import { Check, ClipboardCheck, MessageCircle, Plus, Star, Trash2 } from 'lucide-react';
import { DEFAULT_TOUCH_OPTIONS } from '../data/chapters';
import type { ExerciseDef } from '../data/types';
import type { ExerciseAttempt, UserState } from '../types/app';
import { copyToClipboard, formatLetterPrompt } from '../utils/chatExport';

interface SpecialExercisePanelProps {
  specialType: NonNullable<ExerciseDef['specialType']>;
  exercise: ExerciseDef;
  mode: 'local' | 'telegram';
  state: UserState;
  draft: ExerciseAttempt;
  onToggleOption: (opt: string) => void;
  onAnswerChange: (promptId: string, val: string) => void;
  onUpdateAnchors: (updater: (anchors: UserState['anchors']) => UserState['anchors']) => void;
  onNavigateTest: () => void;
  onToast: (msg: string) => void;
}

export const SpecialExercisePanel: React.FC<SpecialExercisePanelProps> = ({
  specialType,
  exercise,
  mode,
  state,
  draft,
  onToggleOption,
  onAnswerChange,
  onUpdateAnchors,
  onNavigateTest,
  onToast,
}) => {
  const [customTouch, setCustomTouch] = useState('');
  const [newPhrase, setNewPhrase] = useState('');
  const [letterTitle, setLetterTitle] = useState('');
  const [letterMethod, setLetterMethod] = useState('От лица мудрого воображаемого друга');
  const [letterContent, setLetterContent] = useState('');

  if (specialType === 'scale-test') {
    const latest =
      state.testAttempts.length > 0
        ? [...state.testAttempts].sort((a, b) => (a.date < b.date ? 1 : -1))[0]
        : null;
    return (
      <div className="card-soft" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
        <div>
          <div style={{ fontWeight: 600, fontSize: 15, marginBottom: 4 }}>
            {latest
              ? `Последний результат: ${latest.totalScore.toFixed(2)} / 5.00 (${latest.level})`
              : 'Интерактивный тест из 12 утверждений с автоподсчётом'}
          </div>
          <div style={{ fontSize: 13.5, color: 'var(--text-muted)' }}>
            {latest
              ? `Пройдено ${state.testAttempts.length} раз(а). Можно перепройти позже, чтобы увидеть динамику.`
              : 'Вопросы 7–12 автоматически пересчитываются с обратной шкалой по методике книги.'}
          </div>
        </div>
        <button className="btn btn-primary" onClick={onNavigateTest}>
          <ClipboardCheck size={16} />
          {latest ? 'Открыть тест и график' : 'Пройти тест сейчас'}
        </button>
      </div>
    );
  }

  if (specialType === 'touches') {
    const allOptions = [...DEFAULT_TOUCH_OPTIONS, ...state.anchors.customTouches];
    const toggleFav = (opt: string) => {
      onUpdateAnchors((a) => ({
        ...a,
        favoriteTouches: a.favoriteTouches.includes(opt)
          ? a.favoriteTouches.filter((x) => x !== opt)
          : [...a.favoriteTouches, opt],
      }));
    };
    const addCustom = () => {
      const val = customTouch.trim();
      if (!val) return;
      onUpdateAnchors((a) => ({
        ...a,
        customTouches: a.customTouches.includes(val) ? a.customTouches : [...a.customTouches, val],
        favoriteTouches: a.favoriteTouches.includes(val) ? a.favoriteTouches : [...a.favoriteTouches, val],
      }));
      setCustomTouch('');
      onToast('Добавлено в «Мои опоры» и SOS-аптечку');
    };
    return (
      <div style={{ marginBottom: 18 }}>
        <p style={{ fontSize: 13.5, color: 'var(--text-muted)', marginTop: 0 }}>
          Отметьте звёздочкой те прикосновения, которые дают ощущение опоры и тепла — они появятся в «Моих опорах» и SOS-аптечке.
        </p>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))', gap: 8, marginBottom: 12 }}>
          {allOptions.map((opt) => {
            const fav = state.anchors.favoriteTouches.includes(opt);
            return (
              <button
                key={opt}
                type="button"
                className={`touch-item ${fav ? 'fav' : ''}`}
                onClick={() => toggleFav(opt)}
              >
                <span style={{ fontSize: 14, textAlign: 'left' }}>{opt}</span>
                <Star
                  size={16}
                  style={{
                    color: fav ? 'var(--ochre)' : 'var(--text-soft)',
                    fill: fav ? 'var(--ochre)' : 'none',
                    flexShrink: 0,
                  }}
                />
              </button>
            );
          })}
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <input
            className="input"
            placeholder="Добавить свой вариант (например: обнять подушку, погладить кота)..."
            value={customTouch}
            onChange={(e) => setCustomTouch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && addCustom()}
          />
          <button className="btn btn-secondary" onClick={addCustom}>
            <Plus size={15} /> Добавить
          </button>
        </div>
      </div>
    );
  }

  if (specialType === 'phrases-builder') {
    const addPhrase = () => {
      const val = newPhrase.trim();
      if (!val) return;
      onUpdateAnchors((a) => ({
        ...a,
        personalPhrases: [...a.personalPhrases, val],
      }));
      setNewPhrase('');
      onToast('Фраза сохранена — она появится в медитации и в «Моих опорах»');
    };
    const removePhrase = (idx: number) => {
      onUpdateAnchors((a) => ({
        ...a,
        personalPhrases: a.personalPhrases.filter((_, i) => i !== idx),
      }));
    };
    return (
      <div>
        {exercise.prompts.map((p) => (
          <div className="field" key={p.id}>
            <label className="field-label">{p.label}</label>
            {p.hint && <div className="field-hint">{p.hint}</div>}
            <textarea
              className="textarea"
              rows={p.rows || 3}
              value={draft.answers[p.id] || ''}
              onChange={(e) => onAnswerChange(p.id, e.target.value)}
              placeholder="Запишите всё, что откликнулось..."
            />
          </div>
        ))}
        <div className="card-soft" style={{ marginTop: 12 }}>
          <div style={{ fontWeight: 600, fontSize: 14.5, marginBottom: 6 }}>
            Мои 2–4 фразы любящей доброты (подставляются в медитацию ниже)
          </div>
          {state.anchors.personalPhrases.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 12 }}>
              {state.anchors.personalPhrases.map((phrase, idx) => (
                <div
                  key={idx}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                    background: 'var(--bg-elevated)',
                    border: '1px solid var(--border)',
                    padding: '8px 12px',
                    borderRadius: 8,
                  }}
                >
                  <span style={{ fontFamily: 'var(--font-serif)', fontSize: 15 }}>«{phrase}»</span>
                  <button
                    className="btn btn-ghost btn-sm"
                    aria-label="Удалить фразу"
                    onClick={() => removePhrase(idx)}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          )}
          <div style={{ display: 'flex', gap: 8 }}>
            <input
              className="input"
              placeholder="Например: Желаю себе чувствовать себя в безопасности"
              value={newPhrase}
              onChange={(e) => setNewPhrase(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && addPhrase()}
            />
            <button className="btn btn-primary" onClick={addPhrase}>
              <Plus size={15} /> Добавить
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (specialType === 'compassionate-letter') {
    const saveLetter = () => {
      if (!letterContent.trim()) return;
      onUpdateAnchors((a) => ({
        ...a,
        compassionateLetters: [
          {
            id: `letter-${Date.now()}`,
            date: new Date().toISOString(),
            title: letterTitle.trim() || 'Письмо себе',
            method: letterMethod,
            content: letterContent.trim(),
          },
          ...a.compassionateLetters,
        ],
      }));
      setLetterTitle('');
      setLetterContent('');
      onToast(
        mode === 'telegram'
          ? 'Письмо сохранено в «Мои опоры»'
          : 'Письмо сохранено в «Мои опоры» и user-data/markdown/letters.md'
      );
    };
    return (
      <div>
        <div className="field">
          <label className="field-label">Название письма (о чём оно)</label>
          <input
            className="input"
            placeholder="Например: Когда я снова перегружаю себя работой"
            value={letterTitle}
            onChange={(e) => setLetterTitle(e.target.value)}
          />
        </div>
        <div className="field">
          <label className="field-label">Выберите метод</label>
          <select className="input" value={letterMethod} onChange={(e) => setLetterMethod(e.target.value)}>
            <option>От лица мудрого воображаемого друга</option>
            <option>Как близкому другу с такими же трудностями</option>
            <option>От сострадательной части себя той части, которой трудно</option>
          </select>
        </div>
        <div className="field">
          <label className="field-label">Текст письма</label>
          <textarea
            className="textarea"
            rows={7}
            placeholder="Дорогой / дорогая…, я вижу, как тебе сейчас непросто…"
            value={letterContent}
            onChange={(e) => setLetterContent(e.target.value)}
          />
        </div>
        <button className="btn btn-primary" onClick={saveLetter} disabled={!letterContent.trim()}>
          Сохранить письмо
        </button>

        {state.anchors.compassionateLetters.length > 0 && (
          <div style={{ marginTop: 22 }}>
            <div style={{ fontWeight: 600, fontSize: 14.5, marginBottom: 10 }}>
              Сохранённые письма ({state.anchors.compassionateLetters.length})
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {state.anchors.compassionateLetters.map((letter) => (
                <div key={letter.id} className="card-soft">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                    <div>
                      <strong>{letter.title}</strong>{' '}
                      <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                        · {new Date(letter.date).toLocaleDateString('ru-RU')}
                      </span>
                    </div>
                    <div style={{ display: 'flex', gap: 4 }}>
                      <button
                        className="btn btn-ghost btn-sm"
                        onClick={async () => {
                          const ok = await copyToClipboard(formatLetterPrompt(letter, mode === 'local'));
                          onToast(ok ? 'Письмо скопировано для чата' : 'Не удалось скопировать');
                        }}
                      >
                        <MessageCircle size={13} /> В чат
                      </button>
                      <button
                        className="btn btn-ghost btn-sm"
                        aria-label="Удалить письмо"
                        onClick={() =>
                          onUpdateAnchors((a) => ({
                            ...a,
                            compassionateLetters: a.compassionateLetters.filter((x) => x.id !== letter.id),
                          }))
                        }
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 6 }}>{letter.method}</div>
                  <div style={{ whiteSpace: 'pre-wrap', fontFamily: 'var(--font-serif)', fontSize: 15, lineHeight: 1.65 }}>
                    {letter.content}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  if (specialType === 'vow') {
    return (
      <div className="field">
        <label className="field-label">Запишите вашу клятву («Пусть я…» или «Я клянусь… как могу»)</label>
        <textarea
          className="textarea"
          rows={3}
          placeholder="Например: Пусть я буду бережным(ой) к себе и честным(ой) с другими, как могу."
          value={state.anchors.vow}
          onChange={(e) => onUpdateAnchors((a) => ({ ...a, vow: e.target.value }))}
        />
        <div style={{ fontSize: 12.5, color: 'var(--sage)', marginTop: 6 }}>
          Клятва автоматически закрепляется на Главной и в разделе «Мои опоры».
        </div>
      </div>
    );
  }

  if (specialType === 'core-beliefs' && exercise.options) {
    return (
      <div className="field">
        <label className="field-label">Отметьте убеждения, которые иногда появляются:</label>
        <div className="chip-group">
          {exercise.options.map((opt) => {
            const active = (draft.selectedOptions || []).includes(opt);
            return (
              <button
                key={opt}
                type="button"
                className={`chip ${active ? 'selected' : ''}`}
                onClick={() => onToggleOption(opt)}
              >
                {active && <Check size={13} />}
                {opt}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  if (specialType === 'stress-matrix') {
    const groups = [
      { title: 'Физические занятия (питание, физическая нагрузка, сон)', prefix: 'physical' },
      { title: 'Психологические занятия (психотерапия, книги, музыка)', prefix: 'psych' },
      { title: 'Занятия, связанные с отношениями (семья, группы, партнер)', prefix: 'rel' },
      { title: 'Занятия на работе (часы в неделю, время за экраном, перерывы)', prefix: 'work' },
    ];
    return (
      <div className="data-table-wrap" style={{ marginTop: 8 }}>
        <table className="data-table">
          <thead>
            <tr>
              <th>Сфера</th>
              <th>Полезные</th>
              <th>Вредные</th>
              <th>Изменения</th>
            </tr>
          </thead>
          <tbody>
            {groups.map((g) => (
              <tr key={g.prefix}>
                <td style={{ fontWeight: 500, minWidth: 160 }}>{g.title}</td>
                {['good', 'bad', 'change'].map((col) => {
                  const id = `${g.prefix}-${col}`;
                  return (
                    <td key={id} style={{ minWidth: 170 }}>
                      <textarea
                        className="textarea"
                        rows={3}
                        style={{ minHeight: 68, fontSize: 13.5 }}
                        value={draft.answers[id] || ''}
                        onChange={(e) => onAnswerChange(id, e.target.value)}
                      />
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  if (specialType === 'gratitude-5-5') {
    const big = exercise.prompts.filter((p) => p.id.startsWith('big-'));
    const small = exercise.prompts.filter((p) => p.id.startsWith('small-'));
    return (
      <div className="dash-grid">
        <div>
          <h4 style={{ margin: '0 0 10px', fontFamily: 'var(--font-serif)' }}>5 больших вещей</h4>
          {big.map((p, i) => (
            <div className="field" key={p.id} style={{ marginBottom: 10 }}>
              <input
                className="input"
                placeholder={`${i + 1}. ${p.placeholder || ''}`}
                value={draft.answers[p.id] || ''}
                onChange={(e) => onAnswerChange(p.id, e.target.value)}
              />
            </div>
          ))}
        </div>
        <div>
          <h4 style={{ margin: '0 0 10px', fontFamily: 'var(--font-serif)' }}>5 маленьких вещей</h4>
          {small.map((p, i) => (
            <div className="field" key={p.id} style={{ marginBottom: 10 }}>
              <input
                className="input"
                placeholder={`${i + 1}. ${p.placeholder || ''}`}
                value={draft.answers[p.id] || ''}
                onChange={(e) => onAnswerChange(p.id, e.target.value)}
              />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (specialType === 'appreciate-5') {
    const qualities = exercise.prompts.filter((p) => p.id.startsWith('q'));
    const helpers = exercise.prompts.find((p) => p.id === 'helpers');
    return (
      <div>
        {qualities.map((p, i) => (
          <div className="field" key={p.id} style={{ marginBottom: 10 }}>
            <input
              className="input"
              placeholder={`${i + 1}. Качество, которое я в себе ценю…`}
              value={draft.answers[p.id] || ''}
              onChange={(e) => onAnswerChange(p.id, e.target.value)}
            />
          </div>
        ))}
        {helpers && (
          <div className="field" style={{ marginTop: 14 }}>
            <label className="field-label">{helpers.label}</label>
            <textarea
              className="textarea"
              rows={3}
              value={draft.answers[helpers.id] || ''}
              onChange={(e) => onAnswerChange(helpers.id, e.target.value)}
            />
          </div>
        )}
      </div>
    );
  }

  return null;
};
