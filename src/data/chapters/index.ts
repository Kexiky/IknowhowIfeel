import type { Chapter, ExerciseDef, InformalPracticeDef, MeditationDef, YinYangAspect, YinYangSide } from '../types';
import { introChapter } from './intro';
import { ch01 } from './ch01';
import { ch02 } from './ch02';
import { ch03 } from './ch03';
import { ch04 } from './ch04';
import { ch05 } from './ch05';
import { ch06 } from './ch06';
import { ch07 } from './ch07';
import { ch08 } from './ch08';
import { ch09 } from './ch09';
import { ch10 } from './ch10';
import { ch11 } from './ch11';
import { ch12 } from './ch12';
import { ch13 } from './ch13';
import { ch14 } from './ch14';
import { ch15 } from './ch15';
import { ch16 } from './ch16';
import { ch17 } from './ch17';
import { ch18 } from './ch18';
import { ch19 } from './ch19';
import { ch20 } from './ch20';
import { ch21 } from './ch21';
import { ch22 } from './ch22';
import { ch23 } from './ch23';
import { ch24 } from './ch24';
import { epilogueChapter } from './epilogue';

export const CHAPTERS: Chapter[] = [
  introChapter,
  ch01,
  ch02,
  ch03,
  ch04,
  ch05,
  ch06,
  ch07,
  ch08,
  ch09,
  ch10,
  ch11,
  ch12,
  ch13,
  ch14,
  ch15,
  ch16,
  ch17,
  ch18,
  ch19,
  ch20,
  ch21,
  ch22,
  ch23,
  ch24,
  epilogueChapter,
];

export const CHAPTER_BY_ID = new Map<string, Chapter>(CHAPTERS.map((c) => [c.id, c]));

export interface PracticeCatalogItem {
  id: string;
  title: string;
  kind: 'meditation' | 'informal' | 'exercise';
  chapterId: string;
  chapterLabel: string;
  defaultMinutes?: number;
  yinYang?: { side: YinYangSide; aspect: YinYangAspect };
  meditation?: MeditationDef;
  informal?: InformalPracticeDef;
  exercise?: ExerciseDef;
}

export const PRACTICE_CATALOG: PracticeCatalogItem[] = [];

for (const ch of CHAPTERS) {
  const chapterLabel = ch.number !== null ? `Глава ${ch.number}` : ch.shortTitle;
  for (const block of ch.blocks) {
    if (block.type === 'meditation') {
      PRACTICE_CATALOG.push({
        id: block.data.id,
        title: block.data.title,
        kind: 'meditation',
        chapterId: ch.id,
        chapterLabel,
        defaultMinutes: block.data.defaultMinutes,
        yinYang: block.data.yinYang,
        meditation: block.data,
      });
    } else if (block.type === 'informal') {
      PRACTICE_CATALOG.push({
        id: block.data.id,
        title: block.data.title,
        kind: 'informal',
        chapterId: ch.id,
        chapterLabel,
        defaultMinutes: 5,
        yinYang: block.data.yinYang,
        informal: block.data,
      });
    } else if (block.type === 'exercise') {
      PRACTICE_CATALOG.push({
        id: block.data.id,
        title: block.data.title,
        kind: 'exercise',
        chapterId: ch.id,
        chapterLabel,
        defaultMinutes: 10,
        yinYang: block.data.yinYang,
        exercise: block.data,
      });
    }
  }
}

export const ALL_MEDITATIONS: { item: MeditationDef; chapterId: string; chapterLabel: string }[] = PRACTICE_CATALOG
  .filter((p): p is PracticeCatalogItem & { meditation: MeditationDef } => p.kind === 'meditation' && !!p.meditation)
  .map((p) => ({ item: p.meditation, chapterId: p.chapterId, chapterLabel: p.chapterLabel }));

export const YIN_YANG_LABELS: Record<YinYangAspect, { label: string; side: YinYangSide }> = {
  support: { label: 'Поддержка', side: 'yin' },
  soothing: { label: 'Утешение', side: 'yin' },
  validation: { label: 'Валидация', side: 'yin' },
  protection: { label: 'Защита', side: 'yang' },
  providing: { label: 'Обеспечение', side: 'yang' },
  motivating: { label: 'Мотивация', side: 'yang' },
};

export const DEFAULT_TOUCH_OPTIONS = [
  'одна ладонь на сердце',
  'две ладони на сердце',
  'мягкое поглаживание груди',
  'ладонь «чашечкой» на кулаке другой ладони на сердце',
  'одна ладонь на сердце, другая на животе',
  'обе ладони на животе',
  'лицо в ладонях',
  'нежное поглаживание рук',
  'перекрещенные руки, как бы обнимаете самого себя',
  'одна рука нежно держит другую',
];
