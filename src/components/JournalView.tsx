import React, { useMemo, useState } from 'react';
import { MessageCircle, Plus, Search, Trash2 } from 'lucide-react';
import type { JournalEntry } from '../types/app';
import { copyToClipboard, formatJournalPrompt } from '../utils/chatExport';

interface JournalViewProps {
  mode: 'local' | 'telegram';
  entries: JournalEntry[];
  onSaveEntry: (entry: JournalEntry) => void;
  onDeleteEntry: (id: string) => void;
  onToast: (msg: string) => void;
}

const EMOTION_TAGS = [
  'Стыд',
  'Грусть',
  'Тревога',
  'Раздражение',
  'Гнев',
  'Страх',
  'Одиночество',
  'Усталость',
  'Вина',
  'Смущение',
  'Разочарование',
  'Напряжение',
];

export const JournalView: React.FC<JournalViewProps> = ({
  mode,
  entries,
  onSaveEntry,
  onDeleteEntry,
  onToast,
}) => {
  const [title, setTitle] = useState('');
  const [emotions, setEmotions] = useState<string[]>([]);
  const [situation, setSituation] = useState('');
  const [mindfulness, setMindfulness] = useState('');
  const [commonHumanity, setCommonHumanity] = useState('');
  const [selfKindness, setSelfKindness] = useState('');
  const [search, setSearch] = useState('');
  const [filterEmotion, setFilterEmotion] = useState<string | null>(null);

  const toggleEmotion = (e: string) => {
    setEmotions((prev) => (prev.includes(e) ? prev.filter((x) => x !== e) : [...prev, e]));
  };

  const handleSave = () => {
    if (!situation.trim() && !mindfulness.trim() && !commonHumanity.trim() && !selfKindness.trim()) {
      return;
    }
    const entry: JournalEntry = {
      id: `j-${Date.now()}`,
      date: new Date().toISOString(),
      title: title.trim() || 'Вечерняя запись',
      emotions,
      situation: situation.trim(),
      mindfulness: mindfulness.trim(),
      commonHumanity: commonHumanity.trim(),
      selfKindness: selfKindness.trim(),
    };
    onSaveEntry(entry);
    setTitle('');
    setEmotions([]);
    setSituation('');
    setMindfulness('');
    setCommonHumanity('');
    setSelfKindness('');
    onToast(
      mode === 'telegram'
        ? 'Запись добавлена в дневник'
        : 'Запись добавлена в дневник и user-data/markdown/journal.md'
    );
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...entries]
      .sort((a, b) => (a.date < b.date ? 1 : -1))
      .filter((e) => {
        if (filterEmotion && !e.emotions.includes(filterEmotion)) return false;
        if (!q) return true;
        return [e.title, e.situation, e.mindfulness, e.commonHumanity, e.selfKindness, e.emotions.join(' ')]
          .join(' ')
          .toLowerCase()
          .includes(q);
      });
  }, [entries, search, filterEmotion]);

  return (
    <div className="content-container">
      <h1 className="page-title">Дневник самосострадания</h1>
      <p className="page-subtitle">
        Неформальная практика из главы 3: вечером оглянитесь на события дня и опишите то, что вызвало стыд, самоосуждение или боль, через три компонента самосострадания.
      </p>

      <div className="card" style={{ marginBottom: 24 }}>
        <h2 style={{ fontFamily: 'var(--font-serif)', fontSize: 21, margin: '0 0 14px' }}>Новая запись</h2>

        <div className="field">
          <label className="field-label">Короткий заголовок</label>
          <input
            className="input"
            placeholder="Например: Сорвался на коллегу на совещании"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </div>

        <div className="field">
          <label className="field-label">Эмоции (можно отметить несколько)</label>
          <div className="chip-group">
            {EMOTION_TAGS.map((tag) => (
              <button
                key={tag}
                type="button"
                className={`chip ${emotions.includes(tag) ? 'selected' : ''}`}
                onClick={() => toggleEmotion(tag)}
              >
                {tag}
              </button>
            ))}
          </div>
        </div>

        <div className="field">
          <label className="field-label">Ситуация</label>
          <textarea
            className="textarea"
            rows={2}
            placeholder="Что произошло сегодня?"
            value={situation}
            onChange={(e) => setSituation(e.target.value)}
          />
        </div>

        <div className="field">
          <label className="field-label">1. Осознанность</label>
          <div className="field-hint">
            Взвешенно и без осуждения опишите, что вы чувствовали — не обесценивая, но и не драматизируя.
          </div>
          <textarea
            className="textarea"
            rows={3}
            placeholder="Например: Я был раздражен, потом слишком остро отреагировал и почувствовал себя неловко…"
            value={mindfulness}
            onChange={(e) => setMindfulness(e.target.value)}
          />
        </div>

        <div className="field">
          <label className="field-label">2. Человеческая общность</label>
          <div className="field-hint">
            Напомните себе, что несовершенство — часть жизни каждого человека, и отметьте обстоятельства, повлиявшие на реакцию.
          </div>
          <textarea
            className="textarea"
            rows={3}
            placeholder="Например: Все иногда перегибают палку, особенно когда устали и спешат…"
            value={commonHumanity}
            onChange={(e) => setCommonHumanity(e.target.value)}
          />
        </div>

        <div className="field">
          <label className="field-label">3. Доброта к себе</label>
          <div className="field-hint">
            Напишите несколько добрых, поддерживающих слов — как написали бы хорошему другу.
          </div>
          <textarea
            className="textarea"
            rows={3}
            placeholder="Например: Всё в порядке, ты немного ошибся, но это не конец света…"
            value={selfKindness}
            onChange={(e) => setSelfKindness(e.target.value)}
          />
        </div>

        <button className="btn btn-primary" onClick={handleSave}>
          <Plus size={15} /> Сохранить запись в дневник
        </button>
      </div>

      {/* Поиск и список */}
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center', marginBottom: 14 }}>
        <div style={{ position: 'relative', flex: 1, minWidth: 220 }}>
          <Search size={15} style={{ position: 'absolute', left: 11, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-soft)' }} />
          <input
            className="input"
            style={{ paddingLeft: 34 }}
            placeholder="Поиск по записям…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        {filterEmotion && (
          <button className="chip selected" onClick={() => setFilterEmotion(null)}>
            Эмоция: {filterEmotion} ×
          </button>
        )}
      </div>

      {filtered.length === 0 ? (
        <div className="card-soft" style={{ textAlign: 'center', color: 'var(--text-muted)', padding: 32 }}>
          {entries.length === 0 ? 'Пока нет ни одной записи. Попробуйте написать первую вечером.' : 'Ничего не найдено по фильтру.'}
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {filtered.map((entry) => (
            <div key={entry.id} className="card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10, flexWrap: 'wrap', marginBottom: 8 }}>
                <div>
                  <h3 style={{ fontFamily: 'var(--font-serif)', fontSize: 19, margin: 0 }}>{entry.title}</h3>
                  <div style={{ fontSize: 12.5, color: 'var(--text-soft)', marginTop: 2 }}>
                    {new Date(entry.date).toLocaleString('ru-RU')}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button
                    className="btn btn-ghost btn-sm"
                    onClick={async () => {
                      const ok = await copyToClipboard(formatJournalPrompt(entry, mode === 'local'));
                      onToast(ok ? 'Запись скопирована для обсуждения в чате' : 'Не удалось скопировать');
                    }}
                  >
                    <MessageCircle size={14} /> Обсудить
                  </button>
                  <button
                    className="btn btn-ghost btn-sm"
                    aria-label="Удалить запись"
                    onClick={() => onDeleteEntry(entry.id)}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>

              {entry.emotions.length > 0 && (
                <div className="chip-group" style={{ marginBottom: 10 }}>
                  {entry.emotions.map((em) => (
                    <button
                      key={em}
                      type="button"
                      className={`badge ${filterEmotion === em ? 'badge-terracotta' : 'badge-slate'}`}
                      style={{ border: 'none', cursor: 'pointer' }}
                      onClick={() => setFilterEmotion((prev) => (prev === em ? null : em))}
                    >
                      {em}
                    </button>
                  ))}
                </div>
              )}

              {entry.situation && <p style={{ margin: '6px 0', fontSize: 14.5 }}><strong>Ситуация:</strong> {entry.situation}</p>}
              {entry.mindfulness && <p style={{ margin: '6px 0', fontSize: 14.5 }}><strong>Осознанность:</strong> {entry.mindfulness}</p>}
              {entry.commonHumanity && <p style={{ margin: '6px 0', fontSize: 14.5 }}><strong>Человеческая общность:</strong> {entry.commonHumanity}</p>}
              {entry.selfKindness && <p style={{ margin: '6px 0', fontSize: 14.5 }}><strong>Доброта к себе:</strong> {entry.selfKindness}</p>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
