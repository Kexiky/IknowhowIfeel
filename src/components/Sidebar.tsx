import React, { useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  Cloud,
  Compass,
  HardDrive,
  Home,
  LifeBuoy,
  Loader2,
  Moon,
  NotebookPen,
  Shield,
  Sparkles,
  Sun,
  WifiOff,
} from 'lucide-react';
import { CHAPTER_METAS } from '../data/chapters';
import type { AppView, UserState } from '../types/app';
import type { SaveStatus } from '../hooks/useWorkbookState';

interface SidebarProps {
  view: AppView;
  mode: 'local' | 'telegram';
  state: UserState;
  status: SaveStatus;
  errorText: string | null;
  isOwner: boolean;
  mobileOpen: boolean;
  onRetrySync?: () => void;
  onCloseMobile: () => void;
  onNavigate: (view: AppView) => void;
  onOpenSos: () => void;
  onToggleTheme: () => void;
  onSetFontSize: (size: 'sm' | 'md' | 'lg') => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  view,
  mode,
  state,
  status,
  errorText,
  isOwner,
  mobileOpen,
  onRetrySync,
  onCloseMobile,
  onNavigate,
  onOpenSos,
  onToggleTheme,
  onSetFontSize,
}) => {
  const [chaptersExpanded, setChaptersExpanded] = useState(true);

  const navigate = (next: AppView) => {
    onNavigate(next);
    onCloseMobile();
  };

  return (
    <>
      <div
        className={`sidebar-backdrop ${mobileOpen ? 'open' : ''}`}
        onClick={onCloseMobile}
      />
      <aside className={`sidebar ${mobileOpen ? 'open' : ''}`}>
        <div className="sidebar-header">
          <h1 className="brand-title">Осознанное самосострадание</h1>
          <p className="brand-sub">К. Нефф · К. Гермер — рабочая тетрадь</p>
        </div>

        <button className="sos-button" onClick={() => { onCloseMobile(); onOpenSos(); }}>
          <LifeBuoy size={17} />
          SOS / Мне сейчас трудно
        </button>

        <nav className="sidebar-scroll">
          <button
            className={`nav-item ${view.kind === 'dashboard' ? 'active' : ''}`}
            onClick={() => navigate({ kind: 'dashboard' })}
          >
            <Home size={17} />
            Главная
          </button>

          <button
            className={`nav-item ${view.kind === 'journal' ? 'active' : ''}`}
            onClick={() => navigate({ kind: 'journal' })}
          >
            <NotebookPen size={17} />
            Дневник
            {state.journal.length > 0 && (
              <span className="badge badge-sage" style={{ marginLeft: 'auto' }}>
                {state.journal.length}
              </span>
            )}
          </button>

          <button
            className={`nav-item ${view.kind === 'test' ? 'active' : ''}`}
            onClick={() => navigate({ kind: 'test' })}
          >
            <ClipboardCheck size={17} />
            Шкала (тест)
          </button>

          <button
            className={`nav-item ${view.kind === 'practices' ? 'active' : ''}`}
            onClick={() => navigate({ kind: 'practices' })}
          >
            <Sparkles size={17} />
            Практики и медитации
          </button>

          <button
            className={`nav-item ${view.kind === 'anchors' ? 'active' : ''}`}
            onClick={() => navigate({ kind: 'anchors' })}
          >
            <Compass size={17} />
            Мои опоры
          </button>

          {isOwner && (
            <button
              className={`nav-item ${view.kind === 'admin' ? 'active' : ''}`}
              onClick={() => navigate({ kind: 'admin' })}
            >
              <Shield size={17} />
              Доступ и инвайты
            </button>
          )}

          <div style={{ marginTop: 12 }}>
            <button
              className="nav-item"
              onClick={() => setChaptersExpanded((v) => !v)}
              style={{ justifyContent: 'space-between' }}
            >
              <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <BookOpen size={17} />
                Рабочая тетрадь
              </span>
              <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--text-soft)' }}>
                {state.completedChapters.length}/{CHAPTER_METAS.length}
                {chaptersExpanded ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
              </span>
            </button>

            {chaptersExpanded && (
              <div className="chapter-list">
                {CHAPTER_METAS.map((ch) => {
                  const isDone = state.completedChapters.includes(ch.id);
                  const isActive = view.kind === 'chapter' && view.chapterId === ch.id;
                  return (
                    <button
                      key={ch.id}
                      className={`chapter-nav-item ${isActive ? 'active' : ''}`}
                      onClick={() => navigate({ kind: 'chapter', chapterId: ch.id })}
                    >
                      <span className="chapter-nav-label">
                        {ch.number !== null && <span className="chapter-num">{ch.number}.</span>}
                        <span>{ch.shortTitle}</span>
                      </span>
                      {isDone && (
                        <CheckCircle2
                          size={14}
                          style={{ color: 'var(--sage)', flexShrink: 0 }}
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </nav>

        <div className="sidebar-footer">
          <div className="toolbar-row">
            <div className="m3-segmented" title="Тема оформления">
              <button
                className={state.settings.theme === 'light' ? 'active' : ''}
                onClick={() => state.settings.theme !== 'light' && onToggleTheme()}
              >
                <Sun size={13} /> Свет
              </button>
              <button
                className={state.settings.theme === 'dark' ? 'active' : ''}
                onClick={() => state.settings.theme !== 'dark' && onToggleTheme()}
              >
                <Moon size={13} /> Вечер
              </button>
            </div>

            <div className="m3-segmented" title="Размер шрифта чтения">
              {(['sm', 'md', 'lg'] as const).map((sz) => (
                <button
                  key={sz}
                  className={state.settings.fontSize === sz ? 'active' : ''}
                  onClick={() => onSetFontSize(sz)}
                >
                  {sz === 'sm' ? 'А-' : sz === 'md' ? 'А' : 'А+'}
                </button>
              ))}
            </div>
          </div>

          <div
            className={`save-badge ${
              status === 'saved' || status === 'idle'
                ? 'ok'
                : status === 'offline'
                ? 'warn'
                : status === 'error'
                ? 'err'
                : ''
            }`}
            onClick={status === 'offline' && onRetrySync ? onRetrySync : undefined}
            role={status === 'offline' && onRetrySync ? 'button' : undefined}
            title={status === 'offline' ? 'Нажмите, чтобы попробовать синхронизацию' : undefined}
          >
            {status === 'saving' || status === 'loading' ? (
              <>
                <Loader2 size={13} className="spin" />
                {mode === 'telegram' ? 'Сохранение в облако…' : 'Сохранение на диск…'}
              </>
            ) : status === 'offline' ? (
              <>
                <WifiOff size={13} />
                Офлайн · сохранено локально
              </>
            ) : status === 'error' ? (
              <>
                <AlertCircle size={13} />
                {errorText || 'Ошибка сохранения'}
              </>
            ) : mode === 'telegram' ? (
              <>
                <Cloud size={13} />
                Сохранено в облако
              </>
            ) : (
              <>
                <HardDrive size={13} />
                Сохранено на диск
              </>
            )}
          </div>
        </div>
      </aside>
    </>
  );
};
