import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { MeditationDef } from '../data/types';
import { playSingingBowl } from '../utils/audio';
import { renderRichText } from './RichText';

interface MeditationPlayerProps {
  meditation: MeditationDef;
  personalPhrases: string[];
  soundEnabled: boolean;
  onToggleSound: () => void;
  onClose: () => void;
  onComplete: (minutes: number) => void;
}

export const MeditationPlayer: React.FC<MeditationPlayerProps> = ({
  meditation,
  personalPhrases,
  soundEnabled,
  onToggleSound,
  onClose,
  onComplete,
}) => {
  const [durationMin, setDurationMin] = useState(meditation.defaultMinutes || 15);
  const [secondsLeft, setSecondsLeft] = useState((meditation.defaultMinutes || 15) * 60);
  const [running, setRunning] = useState(false);
  const [stepIdx, setStepIdx] = useState(0);
  const [autoAdvance, setAutoAdvance] = useState(true);
  const [finished, setFinished] = useState(false);
  const endTimeRef = useRef<number | null>(null);

  const totalSeconds = durationMin * 60;
  const elapsedSeconds = totalSeconds - secondsLeft;

  // Сброс при смене медитации
  useEffect(() => {
    const mins = meditation.defaultMinutes || 15;
    endTimeRef.current = null;
    setDurationMin(mins);
    setSecondsLeft(mins * 60);
    setRunning(false);
    setStepIdx(0);
    setAutoAdvance(true);
    setFinished(false);
  }, [meditation.id, meditation.defaultMinutes]);

  // Закрытие по Escape и блокировка прокрутки фона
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

  const changeDuration = (min: number) => {
    endTimeRef.current = null;
    setDurationMin(min);
    setSecondsLeft(min * 60);
    setRunning(false);
    setFinished(false);
  };

  useEffect(() => {
    if (!running) return;
    if (endTimeRef.current === null) {
      endTimeRef.current = Date.now() + secondsLeft * 1000;
    }
    const tick = () => {
      if (endTimeRef.current === null) return;
      const remaining = Math.max(0, Math.ceil((endTimeRef.current - Date.now()) / 1000));
      setSecondsLeft(remaining);
      if (remaining <= 0) {
        endTimeRef.current = null;
        setRunning(false);
        setFinished(true);
        if (soundEnabled) playSingingBowl('end');
      }
    };
    tick();
    const id = window.setInterval(tick, 350);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, soundEnabled]);

  useEffect(() => {
    if (!running || !autoAdvance || meditation.steps.length <= 1) return;
    const ratio = elapsedSeconds / Math.max(1, totalSeconds);
    const targetStep = Math.min(meditation.steps.length - 1, Math.floor(ratio * meditation.steps.length));
    if (targetStep !== stepIdx) {
      setStepIdx(targetStep);
    }
  }, [elapsedSeconds, running, autoAdvance, totalSeconds, meditation.steps.length, stepIdx]);

  const handleToggleRun = () => {
    if (!running) {
      endTimeRef.current = Date.now() + secondsLeft * 1000;
      if (elapsedSeconds === 0 && soundEnabled) {
        playSingingBowl('soft');
      }
      setRunning(true);
    } else {
      if (endTimeRef.current !== null) {
        setSecondsLeft(Math.max(0, Math.ceil((endTimeRef.current - Date.now()) / 1000)));
        endTimeRef.current = null;
      }
      setRunning(false);
    }
  };

  const handleFinishAndLog = () => {
    const mins = Math.max(1, Math.round(elapsedSeconds / 60) || durationMin);
    onComplete(mins);
    onClose();
  };

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const ss = String(secondsLeft % 60).padStart(2, '0');
  const step = meditation.steps[stepIdx];

  return (
    <div className="player-overlay">
      <div className="player-topbar">
        <div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Пошаговая медитация</div>
          <div style={{ fontFamily: 'var(--font-serif)', fontWeight: 600, fontSize: 18 }}>
            {meditation.title}
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <button
            className="btn btn-ghost btn-sm"
            onClick={onToggleSound}
            title="Звук поющей чаши"
            aria-label={soundEnabled ? 'Выключить звук поющей чаши' : 'Включить звук поющей чаши'}
          >
            {soundEnabled ? <Volume2 size={17} /> : <VolumeX size={17} />}
          </button>
          <button className="btn btn-secondary btn-sm" onClick={onClose}>
            <X size={16} /> Закрыть
          </button>
        </div>
      </div>

      <div className="player-center">
        {!finished ? (
          <>
            {meditation.hasBreathingPacer && (
              <div className="breathing-orb-wrap">
                <div className={`breathing-orb ${running ? '' : 'paused'}`} />
                <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                  {running ? 'Вдох и мягкий выдох…' : 'Мягкий ритм дыхания'}
                </div>
              </div>
            )}

            <div className="player-timer">
              {mm}:{ss}
            </div>

            <div className="chip-group">
              {[5, 10, 15, 20].map((m) => (
                <button
                  key={m}
                  className={`chip ${durationMin === m ? 'selected' : ''}`}
                  onClick={() => changeDuration(m)}
                >
                  {m} мин
                </button>
              ))}
            </div>

            <div className="player-step-card">
              <div style={{ fontSize: 12.5, color: 'var(--text-soft)', marginBottom: 8 }}>
                Шаг {stepIdx + 1} из {meditation.steps.length}
                {step.section ? ` · ${step.section}` : ''}
              </div>
              <p className="player-step-text">{renderRichText(step.text)}</p>

              {step.subItems && (
                <div style={{ marginTop: 18, display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {step.subItems.map((si, j) => (
                    <div
                      key={j}
                      style={{
                        fontFamily: 'var(--font-serif)',
                        fontStyle: 'italic',
                        fontSize: 17,
                        color: 'var(--sage)',
                      }}
                    >
                      «{si}»
                    </div>
                  ))}
                </div>
              )}

              {meditation.usesPersonalPhrases && personalPhrases.length > 0 && (
                <div
                  className="card-soft"
                  style={{ marginTop: 20, textAlign: 'left', background: 'var(--sage-soft)' }}
                >
                  <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--sage)', marginBottom: 6 }}>
                    Ваши личные фразы любящей доброты (из главы 10):
                  </div>
                  {personalPhrases.map((p, idx) => (
                    <div key={idx} style={{ fontFamily: 'var(--font-serif)', fontSize: 17, marginBottom: 4 }}>
                      «{p}»
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', justifyContent: 'center' }}>
              <button
                className="btn btn-secondary"
                disabled={stepIdx === 0}
                onClick={() => {
                  setAutoAdvance(false);
                  setStepIdx((i) => Math.max(0, i - 1));
                }}
              >
                <ChevronLeft size={16} /> Назад
              </button>

              <button
                type="button"
                className="btn btn-primary"
                style={{ padding: '12px 28px', fontSize: 15 }}
                onClick={handleToggleRun}
              >
                {running ? <Pause size={17} /> : <Play size={17} />}
                <span>{running ? 'Пауза' : elapsedSeconds > 0 ? 'Продолжить' : 'Начать'}</span>
              </button>

              <button
                className="btn btn-secondary"
                disabled={stepIdx === meditation.steps.length - 1}
                onClick={() => {
                  setAutoAdvance(false);
                  setStepIdx((i) => Math.min(meditation.steps.length - 1, i + 1));
                }}
              >
                Далее <ChevronRight size={16} />
              </button>
            </div>

            <div style={{ display: 'flex', gap: 12, alignItems: 'center', fontSize: 13, color: 'var(--text-muted)' }}>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={autoAdvance}
                  onChange={(e) => setAutoAdvance(e.target.checked)}
                />
                Автопереход шагов по таймеру
              </label>
              {elapsedSeconds > 0 && (
                <button className="btn btn-ghost btn-sm" onClick={() => changeDuration(durationMin)}>
                  <RotateCcw size={13} /> Сбросить
                </button>
              )}
              {elapsedSeconds >= 30 && (
                <button className="btn btn-secondary btn-sm" onClick={handleFinishAndLog}>
                  Завершить и записать
                </button>
              )}
            </div>
          </>
        ) : (
          <div className="player-step-card" style={{ textAlign: 'left' }}>
            <h2 style={{ fontFamily: 'var(--font-serif)', fontSize: 26, marginTop: 0, textAlign: 'center' }}>
              Практика завершена
            </h2>
            <p style={{ textAlign: 'center', color: 'var(--text-muted)' }}>
              Вы уделили себе {durationMin} мин. бережного внимания.
            </p>
            {meditation.foodForThought && meditation.foodForThought.length > 0 && (
              <div className="fft-content" style={{ marginTop: 18 }}>
                <div style={{ fontWeight: 600, marginBottom: 8 }}>Пища для размышлений</div>
                {meditation.foodForThought.map((p, i) => (
                  <p key={i} style={{ margin: '0 0 10px' }}>
                    {renderRichText(p)}
                  </p>
                ))}
              </div>
            )}
            <div style={{ display: 'flex', justifyContent: 'center', gap: 10, marginTop: 22 }}>
              <button className="btn btn-primary" onClick={handleFinishAndLog}>
                Записать {durationMin} мин в трекер
              </button>
              <button className="btn btn-ghost" onClick={onClose}>
                Закрыть без записи
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
