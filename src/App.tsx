import React, { useCallback, useEffect, useRef, useState } from 'react';
import { CheckCircle2, LifeBuoy, Lock, Menu } from 'lucide-react';
import { CHAPTER_BY_ID, CHAPTERS } from './data/chapters';
import type { MeditationDef } from './data/types';
import { useWorkbookState } from './hooks/useWorkbookState';
import { initTelegramWebApp, syncTelegramTheme } from './utils/telegram';
import { getLocalReadingStore, saveLocalActiveView } from './utils/readingPosition';
import type {
  AppView,
  ExerciseAttempt,
  JournalEntry,
  PracticeLog,
  ReadingPosition,
  SosTab,
  TestAttempt,
  UserState,
} from './types/app';
import { Sidebar } from './components/Sidebar';
import { Dashboard } from './components/Dashboard';
import { ChapterReader } from './components/ChapterReader';
import { ScaleTestView } from './components/ScaleTestView';
import { JournalView } from './components/JournalView';
import { PracticesView } from './components/PracticesView';
import { MyAnchorsView } from './components/MyAnchorsView';
import { AdminView } from './components/AdminView';
import { MeditationPlayer } from './components/MeditationPlayer';
import { SosModal } from './components/SosModal';
import { BottomNav } from './components/BottomNav';

function getInitialRoute(): { view: AppView; openSos: boolean; hasExplicitHash: boolean } {
  const hash = (window.location.hash || '').replace(/^#\/?/, '').toLowerCase();
  if (hash === 'journal' || hash === 'diary') return { view: { kind: 'journal' }, openSos: false, hasExplicitHash: true };
  if (hash === 'test' || hash === 'scale') return { view: { kind: 'test' }, openSos: false, hasExplicitHash: true };
  if (hash === 'practices') return { view: { kind: 'practices' }, openSos: false, hasExplicitHash: true };
  if (hash === 'anchors') return { view: { kind: 'anchors' }, openSos: false, hasExplicitHash: true };
  if (hash === 'admin') return { view: { kind: 'admin' }, openSos: false, hasExplicitHash: true };
  if (hash === 'sos') return { view: { kind: 'dashboard' }, openSos: true, hasExplicitHash: true };

  const localStore = getLocalReadingStore();
  if (localStore.lastActiveView === 'chapter' && CHAPTER_BY_ID.has(localStore.lastChapterId)) {
    return {
      view: { kind: 'chapter', chapterId: localStore.lastChapterId },
      openSos: false,
      hasExplicitHash: false,
    };
  }
  return { view: { kind: 'dashboard' }, openSos: false, hasExplicitHash: false };
}

export default function App() {
  const {
    state,
    updateState,
    status,
    serverLoaded,
    errorText,
    dataDir,
    mode,
    isOwner,
    authError,
    reminder,
    reminderSaving,
    updateReminder,
  } = useWorkbookState();
  const initialRouteRef = useRef(getInitialRoute());
  const userNavigatedRef = useRef(false);
  const autoResumedFromServerRef = useRef(false);
  const [view, setView] = useState<AppView>(() => initialRouteRef.current.view);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sosState, setSosState] = useState<{ open: boolean; tab: SosTab }>(() => ({
    open: initialRouteRef.current.openSos,
    tab: 'break',
  }));
  const [activeMeditation, setActiveMeditation] = useState<MeditationDef | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    initTelegramWebApp();
  }, []);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    const theme = state.settings.theme;
    const font = state.settings.fontSize;
    document.documentElement.dataset.theme = theme;
    document.documentElement.dataset.font = font;
    document.documentElement.style.colorScheme = theme;
    document.documentElement.style.backgroundColor = theme === 'dark' ? '#121412' : '#faf9f5';
    try {
      localStorage.setItem('msc_theme', theme);
      localStorage.setItem('msc_font', font);
    } catch {
      // ignore storage errors
    }
    syncTelegramTheme(theme);
  }, [state.settings.theme, state.settings.fontSize]);

  useEffect(() => {
    if (serverLoaded && !isOwner && view.kind === 'admin') {
      setView({ kind: 'dashboard' });
    }
  }, [serverLoaded, isOwner, view.kind]);

  useEffect(() => {
    if (
      !serverLoaded ||
      autoResumedFromServerRef.current ||
      userNavigatedRef.current ||
      initialRouteRef.current.hasExplicitHash
    ) {
      return;
    }
    autoResumedFromServerRef.current = true;
    const localStore = getLocalReadingStore();
    if (
      !localStore.lastViewUpdatedAt &&
      state.lastActiveView === 'chapter' &&
      CHAPTER_BY_ID.has(state.lastVisitedChapterId)
    ) {
      saveLocalActiveView('chapter', state.lastVisitedChapterId);
      setView({ kind: 'chapter', chapterId: state.lastVisitedChapterId });
    }
  }, [serverLoaded, state.lastActiveView, state.lastVisitedChapterId]);

  const navigate = useCallback(
    (next: AppView) => {
      userNavigatedRef.current = true;
      setView(next);
      if (next.kind === 'chapter') {
        saveLocalActiveView('chapter', next.chapterId);
        updateState((prev) => ({
          ...prev,
          lastVisitedChapterId: next.chapterId,
          lastActiveView: 'chapter',
        }));
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
        if (next.kind === 'dashboard') {
          saveLocalActiveView('dashboard');
          updateState((prev) => ({
            ...prev,
            lastActiveView: 'dashboard',
          }));
        }
      }
    },
    [updateState]
  );

  const handleSaveReadingPosition = useCallback(
    (chapterId: string, pos: ReadingPosition) => {
      updateState((prev) => ({
        ...prev,
        readingPositions: {
          ...prev.readingPositions,
          [chapterId]: pos,
        },
      }));
    },
    [updateState]
  );

  const handleToggleComplete = useCallback(
    (chapterId: string) => {
      updateState((prev) => {
        const exists = prev.completedChapters.includes(chapterId);
        return {
          ...prev,
          completedChapters: exists
            ? prev.completedChapters.filter((id) => id !== chapterId)
            : [...prev.completedChapters, chapterId],
        };
      }, true);
    },
    [updateState]
  );

  const handleSaveExerciseAttempt = useCallback(
    (exerciseId: string, attempt: ExerciseAttempt) => {
      updateState((prev) => {
        const list = prev.exercises[exerciseId] || [];
        const idx = list.findIndex((x) => x.id === attempt.id);
        const nextList = idx >= 0 ? list.map((x, i) => (i === idx ? attempt : x)) : [attempt, ...list];
        return {
          ...prev,
          exercises: {
            ...prev.exercises,
            [exerciseId]: nextList,
          },
        };
      });
    },
    [updateState]
  );

  const handleUpdateAnchors = useCallback(
    (updater: (anchors: UserState['anchors']) => UserState['anchors']) => {
      updateState((prev) => ({
        ...prev,
        anchors: updater(prev.anchors),
      }));
    },
    [updateState]
  );

  const handleSaveJournal = useCallback(
    (entry: JournalEntry) => {
      updateState((prev) => ({ ...prev, journal: [entry, ...prev.journal] }), true);
    },
    [updateState]
  );

  const handleDeleteJournal = useCallback(
    (id: string) => {
      updateState((prev) => ({ ...prev, journal: prev.journal.filter((e) => e.id !== id) }), true);
    },
    [updateState]
  );

  const handleSaveTest = useCallback(
    (attempt: TestAttempt) => {
      updateState((prev) => ({ ...prev, testAttempts: [attempt, ...prev.testAttempts] }), true);
    },
    [updateState]
  );

  const handleDeleteTest = useCallback(
    (id: string) => {
      updateState((prev) => ({ ...prev, testAttempts: prev.testAttempts.filter((t) => t.id !== id) }), true);
    },
    [updateState]
  );

  const handleLogPractice = useCallback(
    (log: Omit<PracticeLog, 'id' | 'date'>) => {
      updateState(
        (prev) => ({
          ...prev,
          practiceLogs: [
            { ...log, id: `pl-${Date.now()}`, date: new Date().toISOString() },
            ...prev.practiceLogs,
          ],
        }),
        true
      );
      showToast(`Записано: ${log.title} (+${log.minutes} мин)`);
    },
    [updateState, showToast]
  );

  const handleDeleteLog = useCallback(
    (id: string) => {
      updateState((prev) => ({ ...prev, practiceLogs: prev.practiceLogs.filter((l) => l.id !== id) }), true);
    },
    [updateState]
  );

  const currentChapter =
    view.kind === 'chapter' ? CHAPTER_BY_ID.get(view.chapterId) || CHAPTERS[0] : null;

  if (authError) {
    return (
      <div
        style={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 24,
          background: 'var(--bg)',
        }}
      >
        <div className="card" style={{ maxWidth: 460, textAlign: 'center', padding: '36px 28px' }}>
          <div
            style={{
              width: 56,
              height: 56,
              borderRadius: '50%',
              background: 'var(--sage-soft)',
              color: 'var(--sage)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              marginBottom: 16,
            }}
          >
            <Lock size={26} />
          </div>
          <h1 style={{ fontFamily: 'var(--font-serif)', fontSize: 24, margin: '0 0 10px' }}>
            {authError.code === 'forbidden' ? 'Доступ по приглашению' : 'Откройте через Telegram'}
          </h1>
          <p style={{ margin: 0, fontSize: 15, color: 'var(--text-muted)', lineHeight: 1.6 }}>
            {authError.message}
          </p>
        </div>
      </div>
    );
  }

  const mobileTitle =
    view.kind === 'dashboard'
      ? 'Самосострадание'
      : view.kind === 'chapter'
      ? currentChapter?.shortTitle || 'Тетрадь'
      : view.kind === 'journal'
      ? 'Дневник'
      : view.kind === 'test'
      ? 'Шкала'
      : view.kind === 'practices'
      ? 'Практики'
      : view.kind === 'admin'
      ? 'Доступ и инвайты'
      : 'Мои опоры';

  return (
    <div className="app-shell">
      <header className="mobile-topbar">
        <button className="icon-btn" onClick={() => setMobileMenuOpen(true)} aria-label="Открыть меню">
          <Menu size={22} />
        </button>
        <div className="mobile-topbar-title">{mobileTitle}</div>
        <button
          className="icon-btn"
          style={{ color: 'var(--md-sys-color-error)' }}
          onClick={() => setSosState({ open: true, tab: 'break' })}
          aria-label="SOS"
        >
          <LifeBuoy size={22} />
        </button>
      </header>

      <Sidebar
        view={view}
        state={state}
        status={status}
        errorText={errorText}
        isOwner={isOwner}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onNavigate={navigate}
        onOpenSos={() => setSosState({ open: true, tab: 'break' })}
        onToggleTheme={() =>
          updateState(
            (prev) => ({
              ...prev,
              settings: { ...prev.settings, theme: prev.settings.theme === 'dark' ? 'light' : 'dark' },
            }),
            true
          )
        }
        onSetFontSize={(fontSize) =>
          updateState(
            (prev) => ({
              ...prev,
              settings: { ...prev.settings, fontSize },
            }),
            true
          )
        }
      />

      <main className="main-area">
        {view.kind === 'dashboard' && (
          <Dashboard
            state={state}
            mode={mode}
            dataDir={dataDir}
            isOwner={isOwner}
            reminder={reminder}
            reminderSaving={reminderSaving}
            onUpdateReminder={updateReminder}
            onNavigate={navigate}
            onOpenSos={() => setSosState({ open: true, tab: 'break' })}
            onLogPractice={handleLogPractice}
            onToast={showToast}
          />
        )}

        {view.kind === 'chapter' && currentChapter && (
          <ChapterReader
            chapter={currentChapter}
            state={state}
            serverLoaded={serverLoaded}
            onNavigateChapter={(chapterId) => navigate({ kind: 'chapter', chapterId })}
            onToggleComplete={handleToggleComplete}
            onSaveAttempt={handleSaveExerciseAttempt}
            onSaveReadingPosition={handleSaveReadingPosition}
            onUpdateAnchors={handleUpdateAnchors}
            onStartMeditation={(med) => setActiveMeditation(med)}
            onLogPractice={handleLogPractice}
            onOpenSos={(tab = 'break') => setSosState({ open: true, tab })}
            onNavigateView={(kind) => navigate({ kind })}
            onToast={showToast}
          />
        )}

        {view.kind === 'test' && (
          <ScaleTestView
            attempts={state.testAttempts}
            onSaveAttempt={handleSaveTest}
            onDeleteAttempt={handleDeleteTest}
            onToast={showToast}
          />
        )}

        {view.kind === 'journal' && (
          <JournalView
            entries={state.journal}
            onSaveEntry={handleSaveJournal}
            onDeleteEntry={handleDeleteJournal}
            onToast={showToast}
          />
        )}

        {view.kind === 'practices' && (
          <PracticesView
            state={state}
            onStartMeditation={(med) => setActiveMeditation(med)}
            onNavigateChapter={(chapterId) => navigate({ kind: 'chapter', chapterId })}
            onLogPractice={handleLogPractice}
            onDeleteLog={handleDeleteLog}
          />
        )}

        {view.kind === 'anchors' && (
          <MyAnchorsView
            state={state}
            onUpdateAnchors={handleUpdateAnchors}
            onToast={showToast}
          />
        )}

        {view.kind === 'admin' && isOwner && (
          <AdminView onToast={showToast} />
        )}
      </main>

      <BottomNav
        view={view}
        lastChapterId={state.lastVisitedChapterId}
        onNavigate={navigate}
      />

      {sosState.open && (
        <SosModal
          initialTab={sosState.tab}
          state={state}
          onClose={() => setSosState((s) => ({ ...s, open: false }))}
          onLogQuickBreak={() =>
            handleLogPractice({
              practiceId: 'ch04-break',
              title: 'Перерыв на самосострадание',
              kind: 'informal',
              minutes: 3,
            })
          }
        />
      )}

      {activeMeditation && (
        <MeditationPlayer
          meditation={activeMeditation}
          personalPhrases={state.anchors.personalPhrases}
          soundEnabled={state.settings.soundEnabled}
          onToggleSound={() =>
            updateState(
              (prev) => ({
                ...prev,
                settings: { ...prev.settings, soundEnabled: !prev.settings.soundEnabled },
              }),
              true
            )
          }
          onClose={() => setActiveMeditation(null)}
          onComplete={(minutes) =>
            handleLogPractice({
              practiceId: activeMeditation.id,
              title: activeMeditation.title,
              kind: 'meditation',
              minutes,
            })
          }
        />
      )}

      {toast && (
        <div className="toast">
          <CheckCircle2 size={16} style={{ color: '#9fd0b4' }} />
          {toast}
        </div>
      )}
    </div>
  );
}
