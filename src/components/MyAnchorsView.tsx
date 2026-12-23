import React, { useState } from 'react';
import { MessageCircle, Plus, Star, Trash2 } from 'lucide-react';
import { DEFAULT_TOUCH_OPTIONS } from '../data/chapters';
import type { UserState } from '../types/app';
import { copyToClipboard, formatLetterPrompt } from '../utils/chatExport';

interface MyAnchorsViewProps {
  mode: 'local' | 'telegram';
  state: UserState;
  onUpdateAnchors: (updater: (anchors: UserState['anchors']) => UserState['anchors']) => void;
  onToast: (msg: string) => void;
}

export const MyAnchorsView: React.FC<MyAnchorsViewProps> = ({
  mode,
  state,
  onUpdateAnchors,
  onToast,
}) => {
  const [newPhrase, setNewPhrase] = useState('');
  const [newTouch, setNewTouch] = useState('');
  const allTouches = [...DEFAULT_TOUCH_OPTIONS, ...state.anchors.customTouches];

  return (
    <div className="content-container">
      <h1 className="page-title">Мои опоры</h1>
      <p className="page-subtitle">
        Личная копилка ресурсов, которые вы собираете по ходу тетради. Всё, что вы сохраняете здесь, мгновенно доступно на Главной, в плеере медитаций и в SOS-аптечке.
      </p>

      <div className="card" style={{ marginBottom: 18 }}>
        <h2 style={{ fontFamily: 'var(--font-serif)', fontSize: 20, margin: '0 0 10px' }}>
          Моя клятва (глава 14)
        </h2>
        <textarea
          className="textarea"
          rows={3}
          placeholder="Пусть я… / Я клянусь… как могу"
          value={state.anchors.vow}
          onChange={(e) => onUpdateAnchors((a) => ({ ...a, vow: e.target.value }))}
        />
      </div>

      <div className="card" style={{ marginBottom: 18 }}>
        <h2 style={{ fontFamily: 'var(--font-serif)', fontSize: 20, margin: '0 0 10px' }}>
          Мои фразы любящей доброты (глава 10)
        </h2>
        {state.anchors.personalPhrases.length > 0 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 12 }}>
            {state.anchors.personalPhrases.map((p, i) => (
              <div
                key={i}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 10,
                  background: 'var(--sage-soft)',
                  padding: '9px 14px',
                  borderRadius: 8,
                }}
              >
                <span style={{ fontFamily: 'var(--font-serif)', fontSize: 16 }}>«{p}»</span>
                <button
                  className="btn btn-ghost btn-sm"
                  aria-label="Удалить фразу"
                  onClick={() =>
                    onUpdateAnchors((a) => ({
                      ...a,
                      personalPhrases: a.personalPhrases.filter((_, idx) => idx !== i),
                    }))
                  }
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
            placeholder="Добавить фразу…"
            value={newPhrase}
            onChange={(e) => setNewPhrase(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && newPhrase.trim()) {
                onUpdateAnchors((a) => ({ ...a, personalPhrases: [...a.personalPhrases, newPhrase.trim()] }));
                setNewPhrase('');
                onToast('Фраза добавлена');
              }
            }}
          />
          <button
            className="btn btn-primary"
            onClick={() => {
              if (!newPhrase.trim()) return;
              onUpdateAnchors((a) => ({ ...a, personalPhrases: [...a.personalPhrases, newPhrase.trim()] }));
              setNewPhrase('');
              onToast('Фраза добавлена');
            }}
          >
            <Plus size={15} /> Добавить
          </button>
        </div>
      </div>

      <div className="card" style={{ marginBottom: 18 }}>
        <h2 style={{ fontFamily: 'var(--font-serif)', fontSize: 20, margin: '0 0 10px' }}>
          Успокаивающие прикосновения (глава 4)
        </h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 8, marginBottom: 12 }}>
          {allTouches.map((opt) => {
            const fav = state.anchors.favoriteTouches.includes(opt);
            return (
              <button
                key={opt}
                type="button"
                className={`touch-item ${fav ? 'fav' : ''}`}
                onClick={() =>
                  onUpdateAnchors((a) => ({
                    ...a,
                    favoriteTouches: a.favoriteTouches.includes(opt)
                      ? a.favoriteTouches.filter((x) => x !== opt)
                      : [...a.favoriteTouches, opt],
                  }))
                }
              >
                <span style={{ fontSize: 13.5, textAlign: 'left' }}>{opt}</span>
                <Star
                  size={15}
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
            placeholder="Свой вариант прикосновения или опоры…"
            value={newTouch}
            onChange={(e) => setNewTouch(e.target.value)}
          />
          <button
            className="btn btn-secondary"
            onClick={() => {
              const v = newTouch.trim();
              if (!v) return;
              onUpdateAnchors((a) => ({
                ...a,
                customTouches: a.customTouches.includes(v) ? a.customTouches : [...a.customTouches, v],
                favoriteTouches: a.favoriteTouches.includes(v) ? a.favoriteTouches : [...a.favoriteTouches, v],
              }));
              setNewTouch('');
              onToast('Добавлено в опоры');
            }}
          >
            <Plus size={15} /> Добавить
          </button>
        </div>
      </div>

      <div className="card" style={{ marginBottom: 18 }}>
        <h2 style={{ fontFamily: 'var(--font-serif)', fontSize: 20, margin: '0 0 10px' }}>
          Привычное занятие для осознанности (глава 6)
        </h2>
        <input
          className="input"
          placeholder="Например: утренний кофе, душ или чистка зубов"
          value={state.anchors.dailyMindfulActivity}
          onChange={(e) => onUpdateAnchors((a) => ({ ...a, dailyMindfulActivity: e.target.value }))}
        />
      </div>

      <div className="card">
        <h2 style={{ fontFamily: 'var(--font-serif)', fontSize: 20, margin: '0 0 10px' }}>
          Сострадательные письма себе (глава 11)
        </h2>
        {state.anchors.compassionateLetters.length === 0 ? (
          <p style={{ margin: 0, fontSize: 14, color: 'var(--text-muted)' }}>
            Письма, которые вы напишете в главе 11, появятся здесь для бережного перечитывания в трудные дни.
          </p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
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
                <div style={{ whiteSpace: 'pre-wrap', fontFamily: 'var(--font-serif)', fontSize: 15, lineHeight: 1.65 }}>
                  {letter.content}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
