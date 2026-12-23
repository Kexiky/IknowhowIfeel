import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Play,
  Sparkles,
  AlertTriangle,
} from 'lucide-react';
import { CHAPTERS } from '../data/chapters';
import type { Chapter, InformalPracticeDef, MeditationDef } from '../data/types';
import type { ExerciseAttempt, PracticeLog, SosTab, UserState } from '../types/app';
import { ExerciseCard } from './ExerciseCard';
import { renderRichText } from './RichText';

interface ChapterReaderProps {
  chapter: Chapter;
  state: UserState;
  onNavigateChapter: (chapterId: string) => void;
  onToggleComplete: (chapterId: string) => void;
  onSaveAttempt: (exerciseId: string, attempt: ExerciseAttempt) => void;
  onUpdateAnchors: (updater: (anchors: UserState['anchors']) => UserState['anchors']) => void;
  onStartMeditation: (meditation: MeditationDef) => void;
  onLogPractice: (log: Omit<PracticeLog, 'id' | 'date'>) => void;
  onOpenSos: (tab?: SosTab) => void;
  onNavigateView: (kind: 'journal' | 'test' | 'anchors') => void;
  onToast: (msg: string) => void;
}

const ThreeElementsDiagram: React.FC = () => (
  <figure style={{ margin: '28px 0', textAlign: 'center' }}>
    <svg viewBox="0 0 420 330" width="100%" style={{ maxWidth: 420 }}>
      <circle cx="210" cy="118" r="98" fill="var(--sage)" fillOpacity="0.28" stroke="var(--sage)" strokeWidth="2" />
      <circle cx="148" cy="216" r="98" fill="var(--slate)" fillOpacity="0.26" stroke="var(--slate)" strokeWidth="2" />
      <circle cx="272" cy="216" r="98" fill="var(--terracotta)" fillOpacity="0.26" stroke="var(--terracotta)" strokeWidth="2" />
      <text x="210" y="96" textAnchor="middle" fill="var(--text)" fontSize="15" fontWeight="600" fontFamily="var(--font-serif)">
        Доброта к себе
      </text>
      <text x="210" y="114" textAnchor="middle" fill="var(--text-muted)" fontSize="11.5">
        тепло и поддержка
      </text>
      <text x="112" y="230" textAnchor="middle" fill="var(--text)" fontSize="13.5" fontWeight="600" fontFamily="var(--font-serif)">
        Человеческая
      </text>
      <text x="112" y="248" textAnchor="middle" fill="var(--text)" fontSize="13.5" fontWeight="600" fontFamily="var(--font-serif)">
        общность
      </text>
      <text x="306" y="238" textAnchor="middle" fill="var(--text)" fontSize="14" fontWeight="600" fontFamily="var(--font-serif)">
        Осознанность
      </text>
    </svg>
    <figcaption style={{ fontSize: 13.5, color: 'var(--text-muted)', fontWeight: 500 }}>
      Три элемента самосострадания
    </figcaption>
  </figure>
);

const InformalPracticeCard: React.FC<{
  practice: InformalPracticeDef;
  onLog: () => void;
  onQuickAction: (target: NonNullable<InformalPracticeDef['quickAction']>['target']) => void;
}> = ({ practice, onLog, onQuickAction }) => {
  const [fftOpen, setFftOpen] = useState(false);

  return (
    <div className="practice-card informal" id={practice.id}>
      <div className="practice-card-header">
        <div>
          <span className="badge badge-terracotta">Неформальная практика</span>
          <h3 className="practice-card-title">{practice.title}</h3>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {practice.quickAction && (
            <button
              className="btn btn-secondary btn-sm"
              onClick={() => onQuickAction(practice.quickAction!.target)}
            >
              {practice.quickAction.label}
            </button>
          )}
          <button className="btn btn-warm btn-sm" onClick={onLog}>
            <Sparkles size={14} /> Отметить (5 мин)
          </button>
        </div>
      </div>

      <div style={{ fontSize: 15, lineHeight: 1.65, color: 'var(--text-muted)', marginBottom: 14 }}>
        {practice.intro.map((p, i) => (
          <p key={i} style={{ margin: '0 0 10px' }}>
            {renderRichText(p)}
          </p>
        ))}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {practice.steps.map((step, idx) => (
          <div key={idx} className="card-soft" style={{ padding: '12px 16px' }}>
            {step.section && (
              <div style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--terracotta)', marginBottom: 4 }}>
                {step.section}
              </div>
            )}
            <div style={{ fontSize: 14.5, lineHeight: 1.6 }}>{renderRichText(step.text)}</div>
            {step.subItems && (
              <ul style={{ margin: '8px 0 0', paddingLeft: 20, fontSize: 14 }}>
                {step.subItems.map((si, j) => (
                  <li key={j} style={{ marginBottom: 4 }}>{si}</li>
                ))}
              </ul>
            )}
          </div>
        ))}
      </div>

      {practice.foodForThought && practice.foodForThought.length > 0 && (
        <div className="fft-box">
          <button className="fft-toggle" onClick={() => setFftOpen((v) => !v)}>
            {fftOpen ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
            Пища для размышлений
          </button>
          {fftOpen && (
            <div className="fft-content">
              {practice.foodForThought.map((p, i) => (
                <p key={i} style={{ margin: '0 0 10px' }}>
                  {renderRichText(p)}
                </p>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export const ChapterReader: React.FC<ChapterReaderProps> = ({
  chapter,
  state,
  onNavigateChapter,
  onToggleComplete,
  onSaveAttempt,
  onUpdateAnchors,
  onStartMeditation,
  onLogPractice,
  onOpenSos,
  onNavigateView,
  onToast,
}) => {
  const idx = CHAPTERS.findIndex((c) => c.id === chapter.id);
  const prevChapter = idx > 0 ? CHAPTERS[idx - 1] : null;
  const nextChapter = idx < CHAPTERS.length - 1 ? CHAPTERS[idx + 1] : null;
  const isCompleted = state.completedChapters.includes(chapter.id);

  const handleQuickAction = (target: NonNullable<InformalPracticeDef['quickAction']>['target']) => {
    if (target === 'journal') onNavigateView('journal');
    else if (target === 'anchors' || target === 'vow' || target === 'daily-care') onNavigateView('anchors');
    else if (target === 'sos-break') onOpenSos('break');
    else if (target === 'sos-feet') onOpenSos('feet');
    else if (target === 'sos-touches') onOpenSos('touches');
  };

  return (
    <article className="reader-container">
      <div className="chapter-meta">
        {chapter.number !== null && <span className="badge badge-sage">Глава {chapter.number}</span>}
        <span style={{ fontSize: 13, color: 'var(--text-soft)' }}>стр. {chapter.pdfPages}</span>
        {isCompleted && (
          <span className="badge badge-sage">
            <CheckCircle2 size={13} /> Прочитано
          </span>
        )}
      </div>

      <h1 className="chapter-title">{chapter.title}</h1>

      <div className="prose">
        {chapter.blocks.map((block, i) => {
          if (block.type === 'heading') {
            return block.level === 3 ? <h3 key={i}>{block.text}</h3> : <h2 key={i}>{block.text}</h2>;
          }
          if (block.type === 'paragraph') {
            return <p key={i}>{renderRichText(block.text)}</p>;
          }
          if (block.type === 'quote') {
            const cls =
              block.variant === 'formula'
                ? 'quote-formula'
                : block.variant === 'highlight'
                ? 'quote-highlight'
                : 'quote-epigraph';
            return (
              <blockquote key={i} className={cls}>
                <div>{renderRichText(block.text)}</div>
                {block.author && (
                  <footer style={{ marginTop: 6, fontSize: 14, fontStyle: 'normal', color: 'var(--text-soft)' }}>
                    — {block.author}
                  </footer>
                )}
              </blockquote>
            );
          }
          if (block.type === 'story') {
            return (
              <div key={i} className="story-box">
                {block.paragraphs.map((p, j) => (
                  <p key={j}>{renderRichText(p)}</p>
                ))}
              </div>
            );
          }
          if (block.type === 'list') {
            const Tag = block.ordered ? 'ol' : 'ul';
            return (
              <Tag key={i}>
                {block.items.map((item, j) => (
                  <li key={j}>{renderRichText(item)}</li>
                ))}
              </Tag>
            );
          }
          if (block.type === 'callout') {
            const toneClass =
              block.tone === 'safety'
                ? 'callout-safety'
                : block.tone === 'warm'
                ? 'callout-warm'
                : 'callout-info';
            return (
              <div key={i} className={`callout ${toneClass}`}>
                {block.title && (
                  <div className="callout-title">
                    {block.tone === 'safety' && <AlertTriangle size={16} />}
                    {block.title}
                  </div>
                )}
                <div>{renderRichText(block.text)}</div>
              </div>
            );
          }
          if (block.type === 'table') {
            return (
              <div key={i} className="data-table-wrap">
                <table className="data-table">
                  {block.data.caption && <caption>{block.data.caption}</caption>}
                  <thead>
                    <tr>
                      {block.data.headers.map((h, hi) => (
                        <th key={hi}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {block.data.rows.map((row, ri) => (
                      <tr key={ri}>
                        {row.cells.map((cell, ci) => {
                          const link = row.links?.[ci];
                          return (
                            <td key={ci}>
                              {link ? (
                                <button
                                  className="link-btn"
                                  onClick={() => onNavigateChapter(link.chapterId)}
                                >
                                  {link.label}
                                </button>
                              ) : (
                                cell
                              )}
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
          if (block.type === 'diagram') {
            return <ThreeElementsDiagram key={i} />;
          }
          if (block.type === 'exercise') {
            return (
              <ExerciseCard
                key={block.data.id}
                chapterId={chapter.id}
                chapterTitle={chapter.title}
                exercise={block.data}
                state={state}
                onSaveAttempt={onSaveAttempt}
                onUpdateAnchors={onUpdateAnchors}
                onNavigateTest={() => onNavigateView('test')}
                onToast={onToast}
              />
            );
          }
          if (block.type === 'meditation') {
            const med = block.data;
            return (
              <div key={med.id} className="practice-card meditation" id={med.id}>
                <div className="practice-card-header">
                  <div>
                    <span className="badge badge-slate">Медитация · {med.defaultMinutes} мин</span>
                    <h3 className="practice-card-title">{med.title}</h3>
                  </div>
                  <button className="btn btn-primary" onClick={() => onStartMeditation(med)}>
                    <Play size={15} /> Начать медитацию
                  </button>
                </div>
                <div style={{ fontSize: 15, lineHeight: 1.65, color: 'var(--text-muted)' }}>
                  {med.intro.map((p, j) => (
                    <p key={j} style={{ margin: '0 0 10px' }}>
                      {renderRichText(p)}
                    </p>
                  ))}
                </div>
                <details style={{ marginTop: 10 }}>
                  <summary style={{ cursor: 'pointer', fontSize: 13.5, color: 'var(--slate)', fontWeight: 500 }}>
                    Посмотреть текст шагов ({med.steps.length})
                  </summary>
                  <ol style={{ marginTop: 10, fontSize: 14.5, lineHeight: 1.6 }}>
                    {med.steps.map((s, j) => (
                      <li key={j} style={{ marginBottom: 6 }}>
                        {s.section && <strong>{s.section}: </strong>}
                        {renderRichText(s.text)}
                      </li>
                    ))}
                  </ol>
                </details>
              </div>
            );
          }
          if (block.type === 'informal') {
            return (
              <InformalPracticeCard
                key={block.data.id}
                practice={block.data}
                onLog={() =>
                  onLogPractice({
                    practiceId: block.data.id,
                    title: block.data.title,
                    kind: 'informal',
                    minutes: 5,
                  })
                }
                onQuickAction={handleQuickAction}
              />
            );
          }
          return null;
        })}
      </div>

      <footer className="chapter-footer">
        <div style={{ display: 'flex', justifyContent: 'center' }}>
          <button
            className={`btn ${isCompleted ? 'btn-secondary' : 'btn-primary'}`}
            onClick={() => onToggleComplete(chapter.id)}
          >
            <CheckCircle2 size={16} />
            {isCompleted ? 'Глава отмечена как прочитанная' : 'Отметить главу прочитанной'}
          </button>
        </div>

        <div className="chapter-nav-row">
          {prevChapter ? (
            <button
              className="btn btn-secondary"
              onClick={() => onNavigateChapter(prevChapter.id)}
            >
              <ArrowLeft size={15} /> {prevChapter.shortTitle}
            </button>
          ) : (
            <span />
          )}
          {nextChapter && (
            <button
              className="btn btn-secondary"
              onClick={() => onNavigateChapter(nextChapter.id)}
            >
              {nextChapter.shortTitle} <ArrowRight size={15} />
            </button>
          )}
        </div>
      </footer>
    </article>
  );
};
