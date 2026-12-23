import React, { useMemo, useState } from 'react';
import { ArrowRight, Loader2, Play, Plus, Trash2 } from 'lucide-react';
import { loadChapter, PRACTICE_INDEX, YIN_YANG_LABELS } from '../data/chapters';
import type { MeditationDef, YinYangAspect } from '../data/types';
import type { PracticeLog, UserState } from '../types/app';
import { toLocalDateKey } from '../utils/date';

interface PracticesViewProps {
  state: UserState;
  onStartMeditation: (med: MeditationDef) => void;
  onNavigateChapter: (chapterId: string) => void;
  onLogPractice: (log: Omit<PracticeLog, 'id' | 'date'>) => void;
  onDeleteLog: (id: string) => void;
}

export const PracticesView: React.FC<PracticesViewProps> = ({
  state,
  onStartMeditation,
  onNavigateChapter,
  onLogPractice,
  onDeleteLog,
}) => {
  const [kindFilter, setKindFilter] = useState<'all' | 'meditation' | 'informal' | 'exercise'>('all');
  const [aspectFilter, setAspectFilter] = useState<YinYangAspect | 'all'>('all');
  const [manualTitle, setManualTitle] = useState('');
  const [manualMin, setManualMin] = useState(10);
  const [loadingMedId, setLoadingMedId] = useState<string | null>(null);

  const last30Days = useMemo(() => {
    const minsByDay = new Map<string, number>();
    for (const log of state.practiceLogs) {
      const k = toLocalDateKey(log.date);
      if (!k) continue;
      minsByDay.set(k, (minsByDay.get(k) || 0) + (log.minutes || 0));
    }
    const arr: { key: string; day: number; minutes: number }[] = [];
    const now = new Date();
    for (let i = 29; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      const key = toLocalDateKey(d);
      arr.push({ key, day: d.getDate(), minutes: minsByDay.get(key) || 0 });
    }
    return arr;
  }, [state.practiceLogs]);

  const filtered = useMemo(
    () =>
      PRACTICE_INDEX.filter((p) => {
        if (kindFilter !== 'all' && p.kind !== kindFilter) return false;
        if (aspectFilter !== 'all' && p.yinYang?.aspect !== aspectFilter) return false;
        return true;
      }),
    [kindFilter, aspectFilter]
  );

  const sortedLogs = useMemo(
    () => [...state.practiceLogs].sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 12),
    [state.practiceLogs]
  );

  const handleLaunchMeditation = async (chapterId: string, meditationId: string) => {
    setLoadingMedId(meditationId);
    try {
      const chapter = await loadChapter(chapterId);
      const block = chapter.blocks.find(
        (b): b is { type: 'meditation'; data: MeditationDef } =>
          b.type === 'meditation' && b.data.id === meditationId
      );
      if (block) {
        onStartMeditation(block.data);
      }
    } catch (err) {
      console.error('Не удалось загрузить медитацию:', err);
    } finally {
      setLoadingMedId(null);
    }
  };

  return (
    <div className="content-container">
      <h1 className="page-title">Практики и медитации</h1>
      <p className="page-subtitle">
        Полный каталог всех медитаций, неформальных практик и упражнений из 24 глав. Рекомендуемый ориентир книги — около 30 минут в день (формальных и неформальных в сумме).
      </p>

      <div className="dash-grid" style={{ marginBottom: 22 }}>
        <div className="card">
          <div style={{ fontWeight: 600, fontSize: 15, marginBottom: 10 }}>Активность за последние 30 дней</div>
          <div className="heatmap-grid">
            {last30Days.map((d) => {
              const lv = d.minutes === 0 ? '' : d.minutes < 10 ? 'lv1' : d.minutes < 25 ? 'lv2' : 'lv3';
              return (
                <div
                  key={d.key}
                  className={`heatmap-cell ${lv}`}
                  title={`${d.key}: ${d.minutes} мин`}
                >
                  {d.day}
                </div>
              );
            })}
          </div>
          <div style={{ fontSize: 12, color: 'var(--text-soft)', marginTop: 10 }}>
            Наведите на день, чтобы увидеть минуты практики.
          </div>
        </div>

        <div className="card">
          <div style={{ fontWeight: 600, fontSize: 15, marginBottom: 10 }}>Записать офлайн-практику</div>
          <div className="field" style={{ marginBottom: 10 }}>
            <input
              className="input"
              placeholder="Например: Прогулка с любящей добротой"
              value={manualTitle}
              onChange={(e) => setManualTitle(e.target.value)}
            />
          </div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 14 }}>
            <input
              className="input"
              type="number"
              min={1}
              max={180}
              style={{ width: 92 }}
              value={manualMin}
              onChange={(e) => setManualMin(Math.max(1, Number(e.target.value) || 5))}
            />
            <span style={{ fontSize: 13.5, color: 'var(--text-muted)' }}>мин.</span>
            <button
              className="btn btn-primary btn-sm"
              style={{ marginLeft: 'auto' }}
              onClick={() => {
                onLogPractice({
                  practiceId: 'manual',
                  title: manualTitle.trim() || 'Свободная практика',
                  kind: 'informal',
                  minutes: manualMin,
                });
                setManualTitle('');
              }}
            >
              <Plus size={14} /> Сохранить
            </button>
          </div>
          {sortedLogs.length > 0 && (
            <div style={{ borderTop: '1px solid var(--border)', paddingTop: 10, maxHeight: 130, overflowY: 'auto' }}>
              {sortedLogs.map((l) => (
                <div
                  key={l.id}
                  style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12.5, padding: '3px 0' }}
                >
                  <span>
                    <strong>{l.title}</strong> · {l.minutes} мин{' '}
                    <span style={{ color: 'var(--text-soft)' }}>
                      ({new Date(l.date).toLocaleDateString('ru-RU')})
                    </span>
                  </span>
                  <button
                    className="btn btn-ghost btn-sm"
                    aria-label="Удалить запись о практике"
                    style={{ padding: '2px 5px' }}
                    onClick={() => onDeleteLog(l.id)}
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Фильтры */}
      <div className="card-soft" style={{ marginBottom: 18, display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div className="chip-group">
          {[
            { id: 'all', label: `Все (${PRACTICE_INDEX.length})` },
            { id: 'meditation', label: 'Медитации' },
            { id: 'informal', label: 'Неформальные' },
            { id: 'exercise', label: 'Упражнения' },
          ].map((t) => (
            <button
              key={t.id}
              className={`chip ${kindFilter === t.id ? 'selected' : ''}`}
              onClick={() => setKindFilter(t.id as typeof kindFilter)}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="chip-group">
          <span style={{ fontSize: 12.5, color: 'var(--text-muted)', alignSelf: 'center' }}>Инь / Янь:</span>
          <button
            className={`chip ${aspectFilter === 'all' ? 'selected' : ''}`}
            onClick={() => setAspectFilter('all')}
          >
            Любой аспект
          </button>
          {(Object.keys(YIN_YANG_LABELS) as YinYangAspect[]).map((asp) => (
            <button
              key={asp}
              className={`chip ${aspectFilter === asp ? 'selected' : ''}`}
              onClick={() => setAspectFilter(asp)}
            >
              {YIN_YANG_LABELS[asp].side === 'yin' ? 'Инь' : 'Янь'}: {YIN_YANG_LABELS[asp].label}
            </button>
          ))}
        </div>
      </div>

      {/* Карточки */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))', gap: 14 }}>
        {filtered.map((item) => (
          <div key={item.id} className="card" style={{ padding: 18, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 12 }}>
            <div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>
                <span
                  className={`badge ${
                    item.kind === 'meditation'
                      ? 'badge-slate'
                      : item.kind === 'informal'
                      ? 'badge-terracotta'
                      : 'badge-sage'
                  }`}
                >
                  {item.kind === 'meditation'
                    ? `Медитация · ${item.defaultMinutes} мин`
                    : item.kind === 'informal'
                    ? 'Неформальная'
                    : 'Упражнение'}
                </span>
                <span className="badge" style={{ background: 'var(--bg-soft)', color: 'var(--text-muted)' }}>
                  {item.chapterLabel}
                </span>
                {item.yinYang && (
                  <span className="badge badge-ochre">
                    {YIN_YANG_LABELS[item.yinYang.aspect].label}
                  </span>
                )}
              </div>
              <h3 style={{ fontFamily: 'var(--font-serif)', fontSize: 18, margin: 0, lineHeight: 1.3 }}>
                {item.title}
              </h3>
            </div>

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {item.kind === 'meditation' && (
                <button
                  className="btn btn-primary btn-sm"
                  disabled={loadingMedId === item.id}
                  onClick={() => void handleLaunchMeditation(item.chapterId, item.id)}
                >
                  {loadingMedId === item.id ? (
                    <Loader2 size={14} className="spin" />
                  ) : (
                    <Play size={14} />
                  )}{' '}
                  Запустить
                </button>
              )}
              <button
                className="btn btn-secondary btn-sm"
                onClick={() => onNavigateChapter(item.chapterId)}
              >
                Открыть в главе <ArrowRight size={13} />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
