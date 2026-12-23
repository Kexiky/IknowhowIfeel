import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Bookmark,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Play,
  Sparkles,
  AlertTriangle,
} from 'lucide-react';
import { CHAPTER_METAS } from '../data/chapters';
import type { Chapter, InformalPracticeDef, MeditationDef } from '../data/types';
import type { ExerciseAttempt, PracticeLog, ReadingPosition, SosTab, UserState } from '../types/app';
import {
  getLocalReadingPosition,
  pickNewerPosition,
  saveLocalReadingPosition,
} from '../utils/readingPosition';
import { ExerciseCard } from './ExerciseCard';
import { renderRichText } from './RichText';

interface ChapterReaderProps {
  chapter: Chapter;
  targetId?: string;
  mode: 'local' | 'telegram';
  state: UserState;
  serverLoaded: boolean;
  onNavigateChapter: (chapterId: string, targetId?: string) => void;
  onToggleComplete: (chapterId: string) => void;
  onSaveAttempt: (exerciseId: string, attempt: ExerciseAttempt) => void;
  onSaveReadingPosition: (chapterId: string, pos: ReadingPosition) => void;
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
  targetId,
  mode,
  state,
  serverLoaded,
  onNavigateChapter,
  onToggleComplete,
  onSaveAttempt,
  onSaveReadingPosition,
  onUpdateAnchors,
  onStartMeditation,
  onLogPractice,
  onOpenSos,
  onNavigateView,
  onToast,
}) => {
  const idx = CHAPTER_METAS.findIndex((c) => c.id === chapter.id);
  const prevChapter = idx > 0 ? CHAPTER_METAS[idx - 1] : null;
  const nextChapter = idx < CHAPTER_METAS.length - 1 ? CHAPTER_METAS[idx + 1] : null;
  const isCompleted = state.completedChapters.includes(chapter.id);

  const articleRef = useRef<HTMLElement | null>(null);
  const progressFillRef = useRef<HTMLDivElement | null>(null);
  const isRestoringRef = useRef(false);
  const userHasScrolledRef = useRef(false);
  const restoredAtRef = useRef<string>('');
  const lastMeasuredPosRef = useRef<ReadingPosition | null>(null);
  const dirtyForServerRef = useRef(false);
  const lastLocalWriteMsRef = useRef(0);
  const serverDebounceRef = useRef<number | null>(null);
  const restoreReleaseTimerRef = useRef<number | null>(null);
  const highlightTimerRef = useRef<number | null>(null);
  const bannerTimerRef = useRef<number | null>(null);
  const saveReadingPosRef = useRef(onSaveReadingPosition);
  saveReadingPosRef.current = onSaveReadingPosition;

  const [resumedBlockIndex, setResumedBlockIndex] = useState<number | null>(null);
  const [resumeBanner, setResumeBanner] = useState<{ progress: number } | null>(null);

  const setProgressWidth = useCallback((pct: number) => {
    if (progressFillRef.current) {
      progressFillRef.current.style.width = `${pct}%`;
    }
  }, []);

  const clearTimers = useCallback(() => {
    if (restoreReleaseTimerRef.current !== null) {
      window.clearTimeout(restoreReleaseTimerRef.current);
      restoreReleaseTimerRef.current = null;
    }
    if (highlightTimerRef.current !== null) {
      window.clearTimeout(highlightTimerRef.current);
      highlightTimerRef.current = null;
    }
    if (bannerTimerRef.current !== null) {
      window.clearTimeout(bannerTimerRef.current);
      bannerTimerRef.current = null;
    }
  }, []);

  const restoreToPosition = useCallback(
    (savedPos: ReadingPosition) => {
      const article = articleRef.current;
      if (!article) return;

      isRestoringRef.current = true;
      restoredAtRef.current = savedPos.updatedAt;
      setProgressWidth(savedPos.progress);

      const anchorY = window.innerWidth <= 900 ? 80 : 28;
      const targetEl = article.querySelector<HTMLElement>(
        `[data-block-index="${savedPos.blockIndex}"]`
      );
      let targetY = 0;
      if (targetEl) {
        const rect = targetEl.getBoundingClientRect();
        targetY = Math.max(0, window.scrollY + rect.top - anchorY + savedPos.offsetRatio * rect.height);
      } else {
        const maxScroll = Math.max(
          0,
          document.documentElement.scrollHeight - window.innerHeight
        );
        targetY = Math.round((savedPos.progress / 100) * maxScroll);
      }

      window.scrollTo({ top: targetY, behavior: 'auto' });

      setResumedBlockIndex(savedPos.blockIndex);
      setResumeBanner({ progress: savedPos.progress });

      if (highlightTimerRef.current !== null) window.clearTimeout(highlightTimerRef.current);
      highlightTimerRef.current = window.setTimeout(() => {
        setResumedBlockIndex(null);
      }, 2600);

      if (bannerTimerRef.current !== null) window.clearTimeout(bannerTimerRef.current);
      bannerTimerRef.current = window.setTimeout(() => {
        setResumeBanner(null);
      }, 5200);

      if (restoreReleaseTimerRef.current !== null) window.clearTimeout(restoreReleaseTimerRef.current);
      restoreReleaseTimerRef.current = window.setTimeout(() => {
        isRestoringRef.current = false;
      }, 350);
    },
    []
  );

  // Restore saved position when switching chapters
  useEffect(() => {
    userHasScrolledRef.current = false;
    dirtyForServerRef.current = false;
    lastMeasuredPosRef.current = null;
    restoredAtRef.current = '';
    setResumedBlockIndex(null);
    setResumeBanner(null);

    const savedPos = pickNewerPosition(
      state.readingPositions?.[chapter.id],
      getLocalReadingPosition(chapter.id)
    );
    const shouldRestore =
      !targetId &&
      savedPos &&
      (savedPos.blockIndex > 0 || savedPos.offsetRatio > 0.05 || savedPos.progress > 2);

    let raf1 = 0;
    let raf2 = 0;

    if (targetId) {
      isRestoringRef.current = true;
      raf1 = window.requestAnimationFrame(() => {
        raf2 = window.requestAnimationFrame(() => {
          const el = document.getElementById(targetId);
          if (el) {
            el.scrollIntoView({ behavior: 'smooth', block: 'start' });
          } else {
            window.scrollTo({ top: 0, behavior: 'auto' });
          }
          restoreReleaseTimerRef.current = window.setTimeout(() => {
            isRestoringRef.current = false;
          }, 350);
        });
      });
    } else if (shouldRestore && savedPos) {
      raf1 = window.requestAnimationFrame(() => {
        raf2 = window.requestAnimationFrame(() => {
          restoreToPosition(savedPos);
        });
      });
    } else {
      isRestoringRef.current = true;
      setProgressWidth(0);
      window.scrollTo({ top: 0, behavior: 'auto' });
      restoreReleaseTimerRef.current = window.setTimeout(() => {
        isRestoringRef.current = false;
      }, 150);
    }

    return () => {
      if (raf1) window.cancelAnimationFrame(raf1);
      if (raf2) window.cancelAnimationFrame(raf2);
      clearTimers();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chapter.id, targetId]);

  // If server finishes loading with a newer position before the user scrolls, jump to it
  useEffect(() => {
    if (!serverLoaded || userHasScrolledRef.current) return;
    const serverPos = state.readingPositions?.[chapter.id];
    if (!serverPos) return;
    const shouldRestore =
      serverPos.blockIndex > 0 || serverPos.offsetRatio > 0.05 || serverPos.progress > 2;
    if (!shouldRestore) return;

    const localMs = restoredAtRef.current ? Date.parse(restoredAtRef.current) || 0 : 0;
    const serverMs = Date.parse(serverPos.updatedAt) || 0;
    if (serverMs > localMs) {
      const raf = window.requestAnimationFrame(() => {
        restoreToPosition(serverPos);
      });
      return () => window.cancelAnimationFrame(raf);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [serverLoaded, chapter.id]);

  // Track reading position on scroll and persist locally + to server
  useEffect(() => {
    const chapterId = chapter.id;
    let scrollRaf = 0;

    const flushServerPos = () => {
      if (serverDebounceRef.current !== null) {
        window.clearTimeout(serverDebounceRef.current);
        serverDebounceRef.current = null;
      }
      if (dirtyForServerRef.current && lastMeasuredPosRef.current) {
        dirtyForServerRef.current = false;
        saveLocalReadingPosition(chapterId, lastMeasuredPosRef.current);
        saveReadingPosRef.current(chapterId, lastMeasuredPosRef.current);
      }
    };

    const measurePosition = () => {
      const article = articleRef.current;
      if (!article) return;

      const anchorY = window.innerWidth <= 900 ? 80 : 28;
      const blocks = article.querySelectorAll<HTMLElement>('[data-block-index]');
      const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
      const rawPct = maxScroll > 0 ? Math.round((window.scrollY / maxScroll) * 100) : 0;
      const progress = Math.max(0, Math.min(100, rawPct));
      setProgressWidth(progress);

      let activeBlockIndex = 0;
      let offsetRatio = 0;

      if (window.scrollY <= 8) {
        activeBlockIndex = 0;
        offsetRatio = 0;
      } else {
        for (let i = 0; i < blocks.length; i += 1) {
          const el = blocks[i];
          const rect = el.getBoundingClientRect();
          if (rect.bottom > anchorY + 20) {
            activeBlockIndex = Number(el.dataset.blockIndex || 0);
            if (rect.top < anchorY && rect.height > 0) {
              offsetRatio = Math.max(0, Math.min(0.95, (anchorY - rect.top) / rect.height));
            } else {
              offsetRatio = 0;
            }
            break;
          }
          if (i === blocks.length - 1) {
            activeBlockIndex = Number(el.dataset.blockIndex || 0);
            offsetRatio = 0;
          }
        }
      }

      const pos: ReadingPosition = {
        blockIndex: activeBlockIndex,
        offsetRatio: Number(offsetRatio.toFixed(3)),
        progress,
        updatedAt: new Date().toISOString(),
      };
      lastMeasuredPosRef.current = pos;
      dirtyForServerRef.current = true;

      const now = Date.now();
      if (now - lastLocalWriteMsRef.current >= 250) {
        lastLocalWriteMsRef.current = now;
        saveLocalReadingPosition(chapterId, pos);
      }

      if (serverDebounceRef.current !== null) {
        window.clearTimeout(serverDebounceRef.current);
      }
      serverDebounceRef.current = window.setTimeout(() => {
        flushServerPos();
      }, 5000);
    };

    const onScroll = () => {
      if (isRestoringRef.current) return;
      userHasScrolledRef.current = true;
      if (scrollRaf) return;
      scrollRaf = window.requestAnimationFrame(() => {
        scrollRaf = 0;
        measurePosition();
      });
    };

    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        flushServerPos();
      }
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', flushServerPos);

    return () => {
      if (scrollRaf) window.cancelAnimationFrame(scrollRaf);
      window.removeEventListener('scroll', onScroll);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', flushServerPos);
      flushServerPos();
    };
  }, [chapter.id]);

  const handleJumpToStart = useCallback(() => {
    setResumeBanner(null);
    setResumedBlockIndex(null);
    setProgressWidth(0);
    const resetPos: ReadingPosition = {
      blockIndex: 0,
      offsetRatio: 0,
      progress: 0,
      updatedAt: new Date().toISOString(),
    };
    saveLocalReadingPosition(chapter.id, resetPos);
    lastMeasuredPosRef.current = resetPos;
    dirtyForServerRef.current = false;
    onSaveReadingPosition(chapter.id, resetPos);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [chapter.id, onSaveReadingPosition]);

  const handleQuickAction = (target: NonNullable<InformalPracticeDef['quickAction']>['target']) => {
    if (target === 'journal') onNavigateView('journal');
    else if (target === 'anchors' || target === 'vow' || target === 'daily-care') onNavigateView('anchors');
    else if (target === 'sos-break') onOpenSos('break');
    else if (target === 'sos-feet') onOpenSos('feet');
    else if (target === 'sos-touches') onOpenSos('touches');
  };

  return (
    <>
      <div className="reading-progress-bar" aria-hidden="true">
        <div ref={progressFillRef} className="reading-progress-fill" style={{ width: '0%' }} />
      </div>

      <article ref={articleRef} className="reader-container">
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
          let content: React.ReactNode = null;
          if (block.type === 'heading') {
            content = block.level === 3 ? <h3>{block.text}</h3> : <h2>{block.text}</h2>;
          } else if (block.type === 'paragraph') {
            content = <p>{renderRichText(block.text)}</p>;
          } else if (block.type === 'quote') {
            const cls =
              block.variant === 'formula'
                ? 'quote-formula'
                : block.variant === 'highlight'
                ? 'quote-highlight'
                : 'quote-epigraph';
            content = (
              <blockquote className={cls}>
                <div>{renderRichText(block.text)}</div>
                {block.author && (
                  <footer style={{ marginTop: 6, fontSize: 14, fontStyle: 'normal', color: 'var(--text-soft)' }}>
                    — {block.author}
                  </footer>
                )}
              </blockquote>
            );
          } else if (block.type === 'story') {
            content = (
              <div className="story-box">
                {block.paragraphs.map((p, j) => (
                  <p key={j}>{renderRichText(p)}</p>
                ))}
              </div>
            );
          } else if (block.type === 'list') {
            const Tag = block.ordered ? 'ol' : 'ul';
            content = (
              <Tag>
                {block.items.map((item, j) => (
                  <li key={j}>{renderRichText(item)}</li>
                ))}
              </Tag>
            );
          } else if (block.type === 'callout') {
            const toneClass =
              block.tone === 'safety'
                ? 'callout-safety'
                : block.tone === 'warm'
                ? 'callout-warm'
                : 'callout-info';
            content = (
              <div className={`callout ${toneClass}`}>
                {block.title && (
                  <div className="callout-title">
                    {block.tone === 'safety' && <AlertTriangle size={16} />}
                    {block.title}
                  </div>
                )}
                <div>{renderRichText(block.text)}</div>
              </div>
            );
          } else if (block.type === 'table') {
            content = (
              <div className="data-table-wrap">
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
                                  onClick={() => onNavigateChapter(link.chapterId, link.targetId)}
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
          } else if (block.type === 'diagram') {
            content = <ThreeElementsDiagram />;
          } else if (block.type === 'exercise') {
            content = (
              <ExerciseCard
                key={block.data.id}
                chapterId={chapter.id}
                chapterTitle={chapter.title}
                exercise={block.data}
                mode={mode}
                state={state}
                onSaveAttempt={onSaveAttempt}
                onUpdateAnchors={onUpdateAnchors}
                onNavigateTest={() => onNavigateView('test')}
                onToast={onToast}
              />
            );
          } else if (block.type === 'meditation') {
            const med = block.data;
            content = (
              <div className="practice-card meditation" id={med.id}>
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
          } else if (block.type === 'informal') {
            content = (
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
          if (!content) return null;
          return (
            <div
              key={`${chapter.id}-${i}`}
              data-block-index={i}
              className={`reader-block${resumedBlockIndex === i ? ' reader-block-resumed' : ''}`}
            >
              {content}
            </div>
          );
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

      {resumeBanner && (
        <div className="resume-pill" role="status">
          <Bookmark size={14} style={{ color: 'var(--md-sys-color-primary)', flexShrink: 0 }} />
          <span>Продолжаем с места остановки · {resumeBanner.progress}%</span>
          <button type="button" className="resume-pill-btn" onClick={handleJumpToStart}>
            <ArrowUp size={13} /> В начало
          </button>
        </div>
      )}
    </>
  );
};
