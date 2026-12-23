import React from 'react';
import { BookOpen, ClipboardCheck, Home, NotebookPen, Sparkles } from 'lucide-react';
import type { AppView } from '../types/app';

interface BottomNavProps {
  view: AppView;
  lastChapterId: string;
  onNavigate: (view: AppView) => void;
}

export const BottomNav: React.FC<BottomNavProps> = ({ view, lastChapterId, onNavigate }) => {
  const items: { id: string; label: string; icon: React.ReactNode; active: boolean; target: AppView }[] = [
    {
      id: 'home',
      label: 'Главная',
      icon: <Home size={20} />,
      active: view.kind === 'dashboard',
      target: { kind: 'dashboard' },
    },
    {
      id: 'book',
      label: 'Тетрадь',
      icon: <BookOpen size={20} />,
      active: view.kind === 'chapter',
      target: { kind: 'chapter', chapterId: lastChapterId || 'intro' },
    },
    {
      id: 'journal',
      label: 'Дневник',
      icon: <NotebookPen size={20} />,
      active: view.kind === 'journal',
      target: { kind: 'journal' },
    },
    {
      id: 'test',
      label: 'Тест',
      icon: <ClipboardCheck size={20} />,
      active: view.kind === 'test',
      target: { kind: 'test' },
    },
    {
      id: 'practices',
      label: 'Практики',
      icon: <Sparkles size={20} />,
      active: view.kind === 'practices',
      target: { kind: 'practices' },
    },
  ];

  return (
    <nav className="m3-bottom-nav" aria-label="Основная навигация">
      {items.map((item) => (
        <button
          key={item.id}
          type="button"
          className={`m3-bottom-nav-item ${item.active ? 'active' : ''}`}
          onClick={() => onNavigate(item.target)}
        >
          <span className="m3-bottom-nav-pill">{item.icon}</span>
          <span>{item.label}</span>
        </button>
      ))}
    </nav>
  );
};
