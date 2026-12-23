import React, { useEffect, useState } from 'react';
import { LifeBuoy, Star, X } from 'lucide-react';
import { DEFAULT_TOUCH_OPTIONS } from '../data/chapters';
import type { SosTab, UserState } from '../types/app';

interface SosModalProps {
  initialTab: SosTab;
  state: UserState;
  onClose: () => void;
  onLogQuickBreak: () => void;
}

const BREAK_OPTIONS = {
  mindfulness: [
    'Сейчас я испытываю страдание.',
    'Это причиняет мне боль.',
    'Ай! Больно.',
    'Это очень стрессовая ситуация.',
  ],
  humanity: [
    'Страдание — это часть жизни.',
    'Я не один.',
    'У всех людей, включая меня, такое бывает.',
    'Именно такие чувства человек испытывает, сталкиваясь с такими трудностями.',
  ],
  kindness: [
    'Я желаю себе быть добрым к себе.',
    'Я желаю себе дать себе то, что мне нужно.',
    'Я желаю себе принять себя таким, какой я есть.',
    'Я желаю себе быть сильным и терпеливым.',
  ],
};

export const SosModal: React.FC<SosModalProps> = ({
  initialTab,
  state,
  onClose,
  onLogQuickBreak,
}) => {
  const [tab, setTab] = useState<SosTab>(initialTab);
  const [mIdx, setMIdx] = useState(0);
  const [hIdx, setHIdx] = useState(0);
  const [kIdx, setKIdx] = useState(0);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [onClose]);

  const favTouches = state.anchors.favoriteTouches;
  const allTouches = [
    ...favTouches,
    ...DEFAULT_TOUCH_OPTIONS.filter((t) => !favTouches.includes(t)),
  ];

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-card" role="dialog" aria-modal="true" aria-label="SOS-аптечка" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <LifeBuoy size={20} style={{ color: 'var(--sos)' }} />
            <div>
              <div style={{ fontFamily: 'var(--font-serif)', fontWeight: 600, fontSize: 19 }}>
                Мне сейчас трудно
              </div>
              <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                Быстрая опора — можно сделать паузу прямо сейчас
              </div>
            </div>
          </div>
          <button className="btn btn-ghost btn-sm" aria-label="Закрыть" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          <div className="m3-tabs" role="tablist">
            {[
              { id: 'break', label: 'Перерыв' },
              { id: 'touches', label: 'Прикосновения' },
              { id: 'backdraft', label: 'Обратная тяга' },
              { id: 'feet', label: 'Стопы' },
              { id: 'phrases', label: 'Фразы и письма' },
            ].map((t) => (
              <button
                key={t.id}
                role="tab"
                aria-selected={tab === t.id}
                className={`m3-tab ${tab === t.id ? 'active' : ''}`}
                onClick={() => setTab(t.id as SosTab)}
              >
                {t.label}
              </button>
            ))}
          </div>

          {tab === 'break' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="card-soft">
                <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--slate)', marginBottom: 6 }}>
                  1. Осознанность
                </div>
                <div style={{ fontFamily: 'var(--font-serif)', fontSize: 20, marginBottom: 8 }}>
                  «{BREAK_OPTIONS.mindfulness[mIdx]}»
                </div>
                <div className="chip-group">
                  {BREAK_OPTIONS.mindfulness.map((text, i) => (
                    <button key={i} className={`chip ${mIdx === i ? 'selected' : ''}`} onClick={() => setMIdx(i)}>
                      {text}
                    </button>
                  ))}
                </div>
              </div>

              <div className="card-soft">
                <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--terracotta)', marginBottom: 6 }}>
                  2. Человеческая общность
                </div>
                <div style={{ fontFamily: 'var(--font-serif)', fontSize: 20, marginBottom: 8 }}>
                  «{BREAK_OPTIONS.humanity[hIdx]}»
                </div>
                <div className="chip-group">
                  {BREAK_OPTIONS.humanity.map((text, i) => (
                    <button key={i} className={`chip ${hIdx === i ? 'selected' : ''}`} onClick={() => setHIdx(i)}>
                      {text}
                    </button>
                  ))}
                </div>
              </div>

              <div className="card-soft" style={{ background: 'var(--sage-soft)' }}>
                <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--sage)', marginBottom: 6 }}>
                  3. Доброта к себе (+ успокаивающее прикосновение)
                </div>
                <div style={{ fontFamily: 'var(--font-serif)', fontSize: 20, marginBottom: 8 }}>
                  «{BREAK_OPTIONS.kindness[kIdx]}»
                </div>
                <div className="chip-group">
                  {BREAK_OPTIONS.kindness.map((text, i) => (
                    <button key={i} className={`chip ${kIdx === i ? 'selected' : ''}`} onClick={() => setKIdx(i)}>
                      {text}
                    </button>
                  ))}
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <button
                  className="btn btn-primary"
                  onClick={() => {
                    onLogQuickBreak();
                    onClose();
                  }}
                >
                  Отметить «Перерыв на самосострадание» (+3 мин)
                </button>
              </div>
            </div>
          )}

          {tab === 'touches' && (
            <div>
              <p style={{ marginTop: 0, fontSize: 14.5, color: 'var(--text-muted)' }}>
                Попробуйте одно из ваших любимых прикосновений или найдите то, что даёт тепло прямо сейчас (при обратной тяге можно погладить кошку/собаку или обнять подушку).
              </p>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 8 }}>
                {allTouches.map((opt) => {
                  const isFav = favTouches.includes(opt);
                  return (
                    <div key={opt} className={`touch-item ${isFav ? 'fav' : ''}`} style={{ cursor: 'default' }}>
                      <span style={{ fontSize: 14 }}>{opt}</span>
                      {isFav && <Star size={14} style={{ color: 'var(--ochre)', fill: 'var(--ochre)', flexShrink: 0 }} />}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'backdraft' && (
            <div style={{ fontSize: 14.5, lineHeight: 1.65 }}>
              <div className="callout callout-warm" style={{ marginTop: 0 }}>
                <strong>Это не значит, что вы делаете что-то не так.</strong> Когда мы впускаем свежий воздух самосострадания, старая боль иногда выходит наружу — это естественный процесс (глава 8).
              </div>
              <ol style={{ paddingLeft: 20 }}>
                <li style={{ marginBottom: 8 }}>
                  <strong>Спросите себя:</strong> «Что мне нужно прямо сейчас, чтобы почувствовать себя в безопасности?»
                </li>
                <li style={{ marginBottom: 8 }}>
                  <strong>Назовите это:</strong> «Это обратная тяга. А то, что я сейчас чувствую — …»
                </li>
                <li style={{ marginBottom: 8 }}>
                  <strong>Переведите внимание наружу:</strong> звуки вокруг, камень «здесь-и-сейчас», прохладная вода, ощущение стоп на полу.
                </li>
                <li style={{ marginBottom: 8 }}>
                  <strong>Найдите убежище в привычных делах:</strong> чай, тёплый душ, прогулка, музыка, погладить питомца, мытьё посуды.
                </li>
                <li>
                  <strong>Позовите поддержку:</strong> напишите близкому человеку, другу или психотерапевту.
                </li>
              </ol>
            </div>
          )}

          {tab === 'feet' && (
            <div style={{ fontSize: 15, lineHeight: 1.65 }}>
              <p style={{ marginTop: 0, color: 'var(--text-muted)' }}>
                Чем дальше внимание от головы — тем легче. Ощущение контакта с полом возвращает устойчивость.
              </p>
              <ol style={{ paddingLeft: 20 }}>
                <li style={{ marginBottom: 10 }}>Встаньте и почувствуйте, как обе стопы касаются пола.</li>
                <li style={{ marginBottom: 10 }}>Плавно покачайтесь вперёд-назад и в стороны, опишите коленями маленькие круги — заметьте, как меняется давление в стопах.</li>
                <li style={{ marginBottom: 10 }}>Сделайте несколько медленных шагов: подъём стопы → шаг → контакт с полом.</li>
                <li style={{ marginBottom: 10 }}>Сделайте «минутку благодарности» за то, как много работают ваши стопы, удерживая всё тело.</li>
                <li>Остановитесь, почувствуйте всё тело и позвольте себе быть именно таким, какой вы есть.</li>
              </ol>
            </div>
          )}

          {tab === 'phrases' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {state.anchors.personalPhrases.length > 0 && (
                <div className="card-soft" style={{ background: 'var(--sage-soft)' }}>
                  <div style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--sage)', marginBottom: 8 }}>
                    Мои фразы любящей доброты
                  </div>
                  {state.anchors.personalPhrases.map((p, i) => (
                    <div key={i} style={{ fontFamily: 'var(--font-serif)', fontSize: 18, marginBottom: 6 }}>
                      «{p}»
                    </div>
                  ))}
                </div>
              )}

              {state.anchors.vow && (
                <div className="card-soft">
                  <div style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--terracotta)', marginBottom: 4 }}>
                    Моя клятва
                  </div>
                  <div style={{ fontFamily: 'var(--font-serif)', fontSize: 16.5 }}>{state.anchors.vow}</div>
                </div>
              )}

              {state.anchors.compassionateLetters.length > 0 && (
                <div>
                  <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 8 }}>Мои сострадательные письма</div>
                  {state.anchors.compassionateLetters.slice(0, 2).map((l) => (
                    <div key={l.id} className="card-soft" style={{ marginBottom: 8 }}>
                      <strong>{l.title}</strong>
                      <div style={{ whiteSpace: 'pre-wrap', fontFamily: 'var(--font-serif)', fontSize: 14.5, lineHeight: 1.6, marginTop: 6 }}>
                        {l.content}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {state.anchors.personalPhrases.length === 0 &&
                !state.anchors.vow &&
                state.anchors.compassionateLetters.length === 0 && (
                  <p style={{ color: 'var(--text-muted)', margin: 0 }}>
                    Пока личных фраз и писем нет — они появятся по мере прохождения глав 10, 11 и 14 (или их можно добавить в разделе «Мои опоры»).
                  </p>
                )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
