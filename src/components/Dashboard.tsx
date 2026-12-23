import React, { useState } from 'react';
import {
  ArrowRight,
  Bell,
  BellOff,
  BookOpen,
  ClipboardCheck,
  Compass,
  Download,
  Heart,
  LifeBuoy,
  MessageCircle,
  NotebookPen,
  Plus,
  Shield,
  Sparkles,
} from 'lucide-react';
import { downloadMarkdownExport, type ReminderSettings } from '../api/client';
import { CHAPTER_METAS, CHAPTER_META_BY_ID } from '../data/chapters';
import type { AppView, PracticeLog, UserState } from '../types/app';
import { toLocalDateKey } from '../utils/date';

interface DashboardProps {
  state: UserState;
  mode: 'local' | 'telegram';
  dataDir: string | null;
  isOwner: boolean;
  reminder: ReminderSettings | null;
  reminderSaving: boolean;
  onUpdateReminder: (next: ReminderSettings) => Promise<ReminderSettings>;
  onNavigate: (view: AppView) => void;
  onOpenSos: () => void;
  onLogPractice: (log: Omit<PracticeLog, 'id' | 'date'>) => void;
  onToast: (msg: string) => void;
}

function formatTzLabel(offsetMin: number): string {
  const n = Math.round(offsetMin || 0);
  const sign = n < 0 ? '-' : '+';
  const abs = Math.abs(n);
  const hh = Math.floor(abs / 60);
  const mm = abs % 60;
  return mm > 0 ? `UTC${sign}${hh}:${String(mm).padStart(2, '0')}` : `UTC${sign}${hh}`;
}

export const Dashboard: React.FC<DashboardProps> = ({
  state,
  mode,
  dataDir,
  isOwner,
  reminder,
  reminderSaving,
  onUpdateReminder,
  onNavigate,
  onOpenSos,
  onLogPractice,
  onToast,
}) => {
  const [quickMin, setQuickMin] = useState(5);
  const deviceTzOffsetMin = -new Date().getTimezoneOffset();

  const handleReminderChange = (patch: Partial<ReminderSettings>, toastMsg: string) => {
    if (!reminder) return;
    const next: ReminderSettings = {
      enabled: patch.enabled ?? reminder.enabled,
      timeLocal: patch.timeLocal ?? reminder.timeLocal,
      tzOffsetMin: patch.tzOffsetMin ?? reminder.tzOffsetMin,
    };
    onUpdateReminder(next)
      .then(() => onToast(toastMsg))
      .catch(() => onToast('Не удалось сохранить настройки напоминаний'));
  };
  const lastChapter = CHAPTER_META_BY_ID.get(state.lastVisitedChapterId) || CHAPTER_METAS[0];
  const lastPos = state.readingPositions?.[lastChapter.id];
  const progressPct = Math.round((state.completedChapters.length / CHAPTER_METAS.length) * 100);

  const todayStr = toLocalDateKey(new Date());
  const todayMinutes = state.practiceLogs
    .filter((l) => toLocalDateKey(l.date) === todayStr)
    .reduce((acc, l) => acc + (l.minutes || 0), 0);
  const goal = state.settings.dailyGoalMinutes || 30;
  const ringPct = Math.min(100, Math.round((todayMinutes / goal) * 100));

  const latestTest =
    state.testAttempts.length > 0
      ? [...state.testAttempts].sort((a, b) => (a.date < b.date ? 1 : -1))[0]
      : null;

  const r = 42;
  const circ = 2 * Math.PI * r;
  const dashOffset = circ * (1 - ringPct / 100);

  return (
    <div className="content-container">
      <h1 className="page-title">Добро пожаловать в вашу тетрадь</h1>
      <p className="page-subtitle">
        Двигайтесь в своём темпе. Это пространство для бережной практики — здесь нет оценок и спешки.
      </p>

      <div className="dash-grid" style={{ marginBottom: 18 }}>
        {/* Продолжить чтение */}
        <div className="card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 16 }}>
          <div>
            <span className="badge badge-sage">
              <BookOpen size={13} /> Прочитано {state.completedChapters.length} из {CHAPTER_METAS.length} ({progressPct}%)
            </span>
            <h2 style={{ fontFamily: 'var(--font-serif)', fontSize: 22, margin: '12px 0 6px' }}>
              {lastChapter.number !== null ? `Глава ${lastChapter.number}. ` : ''}
              {lastChapter.title}
            </h2>
            <p style={{ margin: 0, fontSize: 13.5, color: 'var(--text-muted)' }}>
              Страницы оригинала: {lastChapter.pdfPages}
              {lastPos && lastPos.progress > 2 ? ` · Остановились на ${lastPos.progress}%` : ''}
            </p>
            <div style={{ marginTop: 14, height: 6, borderRadius: 99, background: 'var(--bg-soft)', overflow: 'hidden' }}>
              <div style={{ width: `${progressPct}%`, height: '100%', background: 'var(--sage)', transition: 'width 0.3s ease' }} />
            </div>
          </div>
          <div>
            <button
              className="btn btn-primary"
              onClick={() => onNavigate({ kind: 'chapter', chapterId: lastChapter.id })}
            >
              Продолжить чтение <ArrowRight size={16} />
            </button>
          </div>
        </div>

        {/* Ежедневная практика */}
        <div className="card" style={{ display: 'flex', alignItems: 'center', gap: 22, flexWrap: 'wrap' }}>
          <svg width="104" height="104" viewBox="0 0 104 104" style={{ flexShrink: 0 }}>
            <circle cx="52" cy="52" r={r} fill="none" stroke="var(--bg-soft)" strokeWidth="9" />
            <circle
              cx="52"
              cy="52"
              r={r}
              fill="none"
              stroke="var(--sage)"
              strokeWidth="9"
              strokeLinecap="round"
              strokeDasharray={circ}
              strokeDashoffset={dashOffset}
              transform="rotate(-90 52 52)"
              style={{ transition: 'stroke-dashoffset 0.35s ease' }}
            />
            <text
              x="52"
              y="50"
              textAnchor="middle"
              fill="var(--text)"
              fontSize="20"
              fontWeight="600"
              fontFamily="var(--font-serif)"
            >
              {todayMinutes}
            </text>
            <text x="52" y="66" textAnchor="middle" fill="var(--text-muted)" fontSize="11">
              из {goal} мин
            </text>
          </svg>

          <div style={{ flex: 1, minWidth: 180 }}>
            <div style={{ fontWeight: 600, fontSize: 15, marginBottom: 4 }}>Практика сегодня</div>
            <p style={{ margin: '0 0 12px', fontSize: 13.5, color: 'var(--text-muted)', lineHeight: 1.45 }}>
              {todayMinutes === 0
                ? 'Даже 2 минуты доброты к себе уже важны.'
                : todayMinutes >= goal
                ? 'Замечательно! Вы уделили себе достаточно времени сегодня.'
                : 'Формальные медитации и неформальные практики одинаково ценны.'}
            </p>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              <select
                className="input"
                style={{ width: 92, padding: '6px 8px', fontSize: 13 }}
                value={quickMin}
                onChange={(e) => setQuickMin(Number(e.target.value))}
              >
                {[3, 5, 10, 15, 20].map((m) => (
                  <option key={m} value={m}>{m} мин</option>
                ))}
              </select>
              <button
                className="btn btn-secondary btn-sm"
                onClick={() =>
                  onLogPractice({
                    practiceId: 'quick-informal',
                    title: 'Неформальная практика',
                    kind: 'informal',
                    minutes: quickMin,
                  })
                }
              >
                <Plus size={14} /> Записать
              </button>
              <button
                className="btn btn-ghost btn-sm"
                onClick={() => onNavigate({ kind: 'practices' })}
              >
                Каталог
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="dash-grid" style={{ marginBottom: 18 }}>
        {/* Шкала самосострадания */}
        <div className="card">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
            <span className="badge badge-slate">
              <ClipboardCheck size={13} /> Шкала самосострадания
            </span>
          </div>
          {latestTest ? (
            <>
              <div style={{ fontFamily: 'var(--font-serif)', fontSize: 30, fontWeight: 600 }}>
                {latestTest.totalScore.toFixed(2)}{' '}
                <span style={{ fontSize: 15, color: 'var(--text-muted)', fontWeight: 400 }}>/ 5.00</span>
              </div>
              <p style={{ margin: '4px 0 14px', fontSize: 13.5, color: 'var(--text-muted)' }}>
                {latestTest.level} · {new Date(latestTest.date).toLocaleDateString('ru-RU')}
              </p>
              <button className="btn btn-secondary btn-sm" onClick={() => onNavigate({ kind: 'test' })}>
                Посмотреть динамику / пройти снова
              </button>
            </>
          ) : (
            <>
              <p style={{ margin: '6px 0 14px', fontSize: 14, color: 'var(--text-muted)', lineHeight: 1.5 }}>
                Пройдите короткий тест из 12 утверждений (глава 3), чтобы увидеть свою отправную точку и отслеживать изменения.
              </p>
              <button className="btn btn-secondary btn-sm" onClick={() => onNavigate({ kind: 'test' })}>
                Пройти тест
              </button>
            </>
          )}
        </div>

        {/* Быстрые действия */}
        <div className="card">
          <span className="badge badge-terracotta" style={{ marginBottom: 12 }}>
            <Sparkles size={13} /> Быстрый доступ
          </span>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <button className="btn btn-secondary" style={{ justifyContent: 'flex-start' }} onClick={() => onNavigate({ kind: 'journal' })}>
              <NotebookPen size={16} /> Новая запись в дневнике самосострадания
            </button>
            <button className="btn btn-secondary" style={{ justifyContent: 'flex-start' }} onClick={() => onNavigate({ kind: 'practices' })}>
              <Heart size={16} /> Запустить медитацию с таймером
            </button>
            <button className="btn btn-secondary" style={{ justifyContent: 'flex-start' }} onClick={onOpenSos}>
              <LifeBuoy size={16} style={{ color: 'var(--sos)' }} /> Открыть SOS-аптечку
            </button>
            {isOwner && (
              <button
                className="btn btn-secondary"
                style={{ justifyContent: 'flex-start' }}
                onClick={() => onNavigate({ kind: 'admin' })}
              >
                <Shield size={16} style={{ color: 'var(--sage)' }} /> Управление доступом и инвайты
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Мои опоры */}
      <div className="card" style={{ marginBottom: 18 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
          <h2 style={{ fontFamily: 'var(--font-serif)', fontSize: 20, margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
            <Compass size={19} style={{ color: 'var(--sage)' }} /> Мои опоры
          </h2>
          <button className="btn btn-ghost btn-sm" onClick={() => onNavigate({ kind: 'anchors' })}>
            Редактировать <ArrowRight size={14} />
          </button>
        </div>

        {state.anchors.vow ? (
          <div className="quote-highlight" style={{ margin: '0 0 14px' }}>
            <div style={{ fontSize: 12, color: 'var(--sage)', fontFamily: 'var(--font-sans)', fontWeight: 600, marginBottom: 4 }}>
              Моя клятва (глава 14)
            </div>
            {state.anchors.vow}
          </div>
        ) : null}

        {state.anchors.personalPhrases.length > 0 && (
          <div style={{ marginBottom: 12 }}>
            <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginBottom: 6 }}>
              Мои фразы любящей доброты (глава 10):
            </div>
            <div className="chip-group">
              {state.anchors.personalPhrases.map((p, i) => (
                <span key={i} className="badge badge-sage" style={{ fontSize: 13, padding: '6px 12px' }}>
                  {p}
                </span>
              ))}
            </div>
          </div>
        )}

        {(state.anchors.favoriteTouches.length > 0 || state.anchors.customTouches.length > 0) && (
          <div>
            <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginBottom: 6 }}>
              Успокаивающие прикосновения (глава 4):
            </div>
            <div className="chip-group">
              {[...new Set([...state.anchors.favoriteTouches, ...state.anchors.customTouches])].map((t, i) => (
                <span key={i} className="badge badge-ochre" style={{ fontSize: 13, padding: '6px 12px' }}>
                  {t}
                </span>
              ))}
            </div>
          </div>
        )}

        {!state.anchors.vow &&
          state.anchors.personalPhrases.length === 0 &&
          state.anchors.favoriteTouches.length === 0 &&
          state.anchors.customTouches.length === 0 && (
            <p style={{ margin: 0, fontSize: 14, color: 'var(--text-muted)' }}>
              По мере прохождения глав здесь будут появляться ваши личные фразы любящей доброты, клятва и успокаивающие прикосновения.
            </p>
          )}
      </div>

      {/* Мягкие ежедневные напоминания (Telegram Serverless) */}
      {mode === 'telegram' && reminder && (
        <div className="card" style={{ marginBottom: 18 }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 12,
              marginBottom: 12,
            }}
          >
            <div>
              <h2
                style={{
                  fontFamily: 'var(--font-serif)',
                  fontSize: 20,
                  margin: '0 0 4px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                }}
              >
                {reminder.enabled ? (
                  <Bell size={19} style={{ color: 'var(--sage)' }} />
                ) : (
                  <BellOff size={19} style={{ color: 'var(--text-muted)' }} />
                )}
                Мягкие ежедневные напоминания
              </h2>
              <p style={{ margin: 0, fontSize: 13.5, color: 'var(--text-muted)' }}>
                {reminder.enabled
                  ? `Бот бережно напишет раз в день около ${reminder.timeLocal} (${formatTzLabel(reminder.tzOffsetMin)}).`
                  : 'Раз в день без давления и счётчиков пропусков. Можно также настроить командой /remind.'}
              </p>
              {reminder.tzOffsetMin !== deviceTzOffsetMin && (
                <button
                  type="button"
                  className="link-btn"
                  style={{ fontSize: 12.5, marginTop: 4 }}
                  disabled={reminderSaving}
                  onClick={() =>
                    handleReminderChange(
                      { tzOffsetMin: deviceTzOffsetMin },
                      `Часовой пояс обновлён на ${formatTzLabel(deviceTzOffsetMin)}`
                    )
                  }
                >
                  Часовой пояс устройства ({formatTzLabel(deviceTzOffsetMin)}) — обновить
                </button>
              )}
            </div>

            <div className="m3-segmented" title="Включить или выключить напоминания">
              <button
                type="button"
                disabled={reminderSaving}
                className={!reminder.enabled ? 'active' : ''}
                onClick={() =>
                  reminder.enabled &&
                  handleReminderChange({ enabled: false }, 'Напоминания выключены')
                }
              >
                Выкл
              </button>
              <button
                type="button"
                disabled={reminderSaving}
                className={reminder.enabled ? 'active' : ''}
                onClick={() =>
                  !reminder.enabled &&
                  handleReminderChange(
                    { enabled: true },
                    `Напоминания включены на ${reminder.timeLocal}`
                  )
                }
              >
                Вкл
              </button>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <input
              type="time"
              className="input"
              style={{ width: 120, padding: '6px 10px', fontSize: 14 }}
              value={reminder.timeLocal}
              disabled={reminderSaving}
              aria-label="Время напоминания"
              onChange={(e) => {
                const val = e.target.value;
                if (/^\d{2}:\d{2}$/.test(val)) {
                  handleReminderChange(
                    { enabled: true, timeLocal: val },
                    `Напоминания настроены на ${val}`
                  );
                }
              }}
            />
            <div className="chip-group">
              {['09:00', '13:00', '20:00', '21:30'].map((t) => {
                const active = reminder.timeLocal === t;
                return (
                  <button
                    key={t}
                    type="button"
                    disabled={reminderSaving}
                    className={`btn btn-sm ${active && reminder.enabled ? 'btn-primary' : 'btn-secondary'}`}
                    onClick={() =>
                      handleReminderChange(
                        { enabled: true, timeLocal: t },
                        `Напоминания включены на ${t}`
                      )
                    }
                  >
                    {t}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Интеграция с чатом и экспорт */}
      <div className="card-soft" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
        <div style={{ flex: 1, minWidth: 240 }}>
          <div style={{ fontWeight: 600, fontSize: 14.5, display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
            <MessageCircle size={16} style={{ color: 'var(--sage)' }} />
            Комбинированная работа с ассистентом
          </div>
          <p style={{ margin: 0, fontSize: 13.5, color: 'var(--text-muted)', lineHeight: 1.5 }}>
            {mode === 'telegram' ? (
              <>
                Ваши записи приватно сохраняются в облачной базе Telegram Serverless. Вы можете получить полный Markdown-файл командой <code>/backup</code> в чате бота или кнопкой справа.
              </>
            ) : (
              <>
                Все ваши ответы автоматически сохраняются на диск в <code>{dataDir}\markdown</code>. В любом упражнении, дневнике или тесте нажмите «Обсудить в чате», чтобы скопировать запись для бережного разбора со мной.
              </>
            )}
          </p>
        </div>
        <button
          className="btn btn-secondary btn-sm"
          onClick={() => {
            downloadMarkdownExport()
              .then((result) =>
                onToast(
                  result === 'sent_to_chat'
                    ? 'Markdown-файл отправлен вам в чат бота'
                    : 'Markdown-файл скачан'
                )
              )
              .catch(() => onToast('Не удалось скачать экспорт'));
          }}
        >
          <Download size={14} /> Скачать весь Markdown
        </button>
      </div>
    </div>
  );
};
