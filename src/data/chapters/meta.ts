import type { Chapter, YinYangAspect, YinYangSide } from '../types';

export type ChapterMeta = Pick<Chapter, 'id' | 'number' | 'shortTitle' | 'title' | 'pdfPages'>;

export const CHAPTER_METAS: ChapterMeta[] = [
  {
    "id": "intro",
    "number": null,
    "shortTitle": "Введение",
    "title": "Введение: Как работать с этим пособием",
    "pdfPages": "4–9"
  },
  {
    "id": "ch01",
    "number": 1,
    "shortTitle": "Что такое самосострадание",
    "title": "Что такое самосострадание?",
    "pdfPages": "10–16"
  },
  {
    "id": "ch02",
    "number": 2,
    "shortTitle": "Чем самосострадание не является",
    "title": "Чем самосострадание не является",
    "pdfPages": "17–21"
  },
  {
    "id": "ch03",
    "number": 3,
    "shortTitle": "Польза самосострадания",
    "title": "Польза самосострадания",
    "pdfPages": "22–26"
  },
  {
    "id": "ch04",
    "number": 4,
    "shortTitle": "Физиология самокритики",
    "title": "Физиология самокритики и самосострадания",
    "pdfPages": "27–32"
  },
  {
    "id": "ch05",
    "number": 5,
    "shortTitle": "Инь–янь самосострадания",
    "title": "Инь-янь самосострадания",
    "pdfPages": "33–37"
  },
  {
    "id": "ch06",
    "number": 6,
    "shortTitle": "Осознанность",
    "title": "Осознанность",
    "pdfPages": "38–42"
  },
  {
    "id": "ch07",
    "number": 7,
    "shortTitle": "Отпустите сопротивление",
    "title": "Отпустите сопротивление",
    "pdfPages": "43–47"
  },
  {
    "id": "ch08",
    "number": 8,
    "shortTitle": "Обратная тяга",
    "title": "Обратная тяга",
    "pdfPages": "48–53"
  },
  {
    "id": "ch09",
    "number": 9,
    "shortTitle": "Развитие любящей доброты",
    "title": "Развитие в себе любящей доброты",
    "pdfPages": "54–57"
  },
  {
    "id": "ch10",
    "number": 10,
    "shortTitle": "Любящая доброта к себе",
    "title": "Любящая доброта к себе",
    "pdfPages": "58–64"
  },
  {
    "id": "ch11",
    "number": 11,
    "shortTitle": "Самосострадание и мотивация",
    "title": "Самосострадание и мотивация",
    "pdfPages": "65–71"
  },
  {
    "id": "ch12",
    "number": 12,
    "shortTitle": "Самосострадание и наши тела",
    "title": "Самосострадание и наши тела",
    "pdfPages": "72–80"
  },
  {
    "id": "ch13",
    "number": 13,
    "shortTitle": "Стадии прогресса",
    "title": "Стадии прогресса",
    "pdfPages": "80–85"
  },
  {
    "id": "ch14",
    "number": 14,
    "shortTitle": "Жить полной жизнью",
    "title": "Жить полной жизнью",
    "pdfPages": "86–92"
  },
  {
    "id": "ch15",
    "number": 15,
    "shortTitle": "Поддерживать других",
    "title": "Поддерживать других, не теряя себя",
    "pdfPages": "93–97"
  },
  {
    "id": "ch16",
    "number": 16,
    "shortTitle": "Трудные эмоции",
    "title": "Столкновение с трудными эмоциями",
    "pdfPages": "98–103"
  },
  {
    "id": "ch17",
    "number": 17,
    "shortTitle": "Самосострадание и стыд",
    "title": "Самосострадание и стыд",
    "pdfPages": "104–111"
  },
  {
    "id": "ch18",
    "number": 18,
    "shortTitle": "В отношениях с другими",
    "title": "Самосострадание в отношениях с другими",
    "pdfPages": "112–118"
  },
  {
    "id": "ch19",
    "number": 19,
    "shortTitle": "Забота о других",
    "title": "Самосострадание и забота о других",
    "pdfPages": "119–124"
  },
  {
    "id": "ch20",
    "number": 20,
    "shortTitle": "Гнев в отношениях",
    "title": "Самосострадание и гнев в отношениях",
    "pdfPages": "125–131"
  },
  {
    "id": "ch21",
    "number": 21,
    "shortTitle": "Самосострадание и прощение",
    "title": "Самосострадание и прощение",
    "pdfPages": "132–138"
  },
  {
    "id": "ch22",
    "number": 22,
    "shortTitle": "Принимать все хорошее",
    "title": "Принимать все хорошее",
    "pdfPages": "139–143"
  },
  {
    "id": "ch23",
    "number": 23,
    "shortTitle": "Ценить себя",
    "title": "Ценить себя",
    "pdfPages": "144–148"
  },
  {
    "id": "ch24",
    "number": 24,
    "shortTitle": "Двигаясь дальше",
    "title": "Двигаясь дальше",
    "pdfPages": "149–150"
  },
  {
    "id": "epilogue",
    "number": null,
    "shortTitle": "Заключение и авторы",
    "title": "Заключительное слово и об авторах",
    "pdfPages": "151, 154"
  }
];

export const CHAPTER_META_BY_ID = new Map<string, ChapterMeta>(
  CHAPTER_METAS.map((c) => [c.id, c])
);

const CHAPTER_LOADERS: Record<string, () => Promise<Chapter>> = {
  intro: () => import('./intro').then((m) => m.introChapter),
  ch01: () => import('./ch01').then((m) => m.ch01),
  ch02: () => import('./ch02').then((m) => m.ch02),
  ch03: () => import('./ch03').then((m) => m.ch03),
  ch04: () => import('./ch04').then((m) => m.ch04),
  ch05: () => import('./ch05').then((m) => m.ch05),
  ch06: () => import('./ch06').then((m) => m.ch06),
  ch07: () => import('./ch07').then((m) => m.ch07),
  ch08: () => import('./ch08').then((m) => m.ch08),
  ch09: () => import('./ch09').then((m) => m.ch09),
  ch10: () => import('./ch10').then((m) => m.ch10),
  ch11: () => import('./ch11').then((m) => m.ch11),
  ch12: () => import('./ch12').then((m) => m.ch12),
  ch13: () => import('./ch13').then((m) => m.ch13),
  ch14: () => import('./ch14').then((m) => m.ch14),
  ch15: () => import('./ch15').then((m) => m.ch15),
  ch16: () => import('./ch16').then((m) => m.ch16),
  ch17: () => import('./ch17').then((m) => m.ch17),
  ch18: () => import('./ch18').then((m) => m.ch18),
  ch19: () => import('./ch19').then((m) => m.ch19),
  ch20: () => import('./ch20').then((m) => m.ch20),
  ch21: () => import('./ch21').then((m) => m.ch21),
  ch22: () => import('./ch22').then((m) => m.ch22),
  ch23: () => import('./ch23').then((m) => m.ch23),
  ch24: () => import('./ch24').then((m) => m.ch24),
  epilogue: () => import('./epilogue').then((m) => m.epilogueChapter),
};

const chapterCache = new Map<string, Chapter>();
const inflightLoads = new Map<string, Promise<Chapter>>();

export function getCachedChapter(id: string): Chapter | undefined {
  return chapterCache.get(id);
}

export function loadChapter(id: string): Promise<Chapter> {
  const cached = chapterCache.get(id);
  if (cached) return Promise.resolve(cached);

  const existing = inflightLoads.get(id);
  if (existing) return existing;

  const loader = CHAPTER_LOADERS[id] || CHAPTER_LOADERS.intro;
  const promise = loader()
    .then((chapter) => {
      chapterCache.set(chapter.id, chapter);
      inflightLoads.delete(id);
      return chapter;
    })
    .catch((err) => {
      inflightLoads.delete(id);
      throw err;
    });

  inflightLoads.set(id, promise);
  return promise;
}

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
