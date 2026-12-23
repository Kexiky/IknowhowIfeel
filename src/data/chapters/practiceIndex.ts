import type { YinYangAspect, YinYangSide } from '../types';

export interface PracticeIndexItem {
  id: string;
  title: string;
  kind: 'meditation' | 'informal' | 'exercise';
  chapterId: string;
  chapterLabel: string;
  defaultMinutes?: number;
  yinYang?: { side: YinYangSide; aspect: YinYangAspect };
}

export const PRACTICE_INDEX: PracticeIndexItem[] = [
  {
    "id": "ch01-friend",
    "title": "Как я обращаюсь с другом?",
    "kind": "exercise",
    "chapterId": "ch01",
    "chapterLabel": "Глава 1",
    "defaultMinutes": 10
  },
  {
    "id": "ch01-self-compassion",
    "title": "Отношение к себе с самосостраданием",
    "kind": "exercise",
    "chapterId": "ch01",
    "chapterLabel": "Глава 1",
    "defaultMinutes": 10
  },
  {
    "id": "ch02-fears",
    "title": "Мои опасения насчет самосострадания",
    "kind": "exercise",
    "chapterId": "ch02",
    "chapterLabel": "Глава 2",
    "defaultMinutes": 10
  },
  {
    "id": "ch02-self-esteem",
    "title": "Как для вас работает самооценка?",
    "kind": "exercise",
    "chapterId": "ch02",
    "chapterLabel": "Глава 2",
    "defaultMinutes": 10
  },
  {
    "id": "ch03-scale",
    "title": "Насколько сострадательно я отношусь к себе?",
    "kind": "exercise",
    "chapterId": "ch03",
    "chapterLabel": "Глава 3",
    "defaultMinutes": 10
  },
  {
    "id": "ch03-journal",
    "title": "Ведение дневника самосострадания",
    "kind": "informal",
    "chapterId": "ch03",
    "chapterLabel": "Глава 3",
    "defaultMinutes": 5
  },
  {
    "id": "ch04-touches",
    "title": "Успокаивающие прикосновения",
    "kind": "exercise",
    "chapterId": "ch04",
    "chapterLabel": "Глава 4",
    "defaultMinutes": 10,
    "yinYang": {
      "side": "yin",
      "aspect": "soothing"
    }
  },
  {
    "id": "ch04-break",
    "title": "Перерыв на самосострадание",
    "kind": "informal",
    "chapterId": "ch04",
    "chapterLabel": "Глава 4",
    "defaultMinutes": 5,
    "yinYang": {
      "side": "yin",
      "aspect": "support"
    }
  },
  {
    "id": "ch04-movement",
    "title": "Сострадательное движение",
    "kind": "informal",
    "chapterId": "ch04",
    "chapterLabel": "Глава 4",
    "defaultMinutes": 5
  },
  {
    "id": "ch05-needs",
    "title": "Какие аспекты самосострадания мне сейчас нужны?",
    "kind": "exercise",
    "chapterId": "ch05",
    "chapterLabel": "Глава 5",
    "defaultMinutes": 10
  },
  {
    "id": "ch06-loving-breath",
    "title": "Любящее дыхание",
    "kind": "meditation",
    "chapterId": "ch06",
    "chapterLabel": "Глава 6",
    "defaultMinutes": 20,
    "yinYang": {
      "side": "yin",
      "aspect": "soothing"
    }
  },
  {
    "id": "ch06-stone",
    "title": "Камень «Здесь и сейчас»",
    "kind": "informal",
    "chapterId": "ch06",
    "chapterLabel": "Глава 6",
    "defaultMinutes": 5
  },
  {
    "id": "ch06-daily-mindfulness",
    "title": "Осознанность в повседневной жизни",
    "kind": "informal",
    "chapterId": "ch06",
    "chapterLabel": "Глава 6",
    "defaultMinutes": 5
  },
  {
    "id": "ch07-ice-cube",
    "title": "Кубик льда",
    "kind": "informal",
    "chapterId": "ch07",
    "chapterLabel": "Глава 7",
    "defaultMinutes": 5
  },
  {
    "id": "ch07-suffering",
    "title": "Как я причиняю себе ненужные страдания?",
    "kind": "exercise",
    "chapterId": "ch07",
    "chapterLabel": "Глава 7",
    "defaultMinutes": 10
  },
  {
    "id": "ch07-notice-resistance",
    "title": "Замечайте сопротивление",
    "kind": "informal",
    "chapterId": "ch07",
    "chapterLabel": "Глава 7",
    "defaultMinutes": 5
  },
  {
    "id": "ch08-feet",
    "title": "Почувствуйте свои стопы",
    "kind": "informal",
    "chapterId": "ch08",
    "chapterLabel": "Глава 8",
    "defaultMinutes": 5,
    "yinYang": {
      "side": "yang",
      "aspect": "protection"
    }
  },
  {
    "id": "ch08-daily-care",
    "title": "Самосострадание в повседневной жизни",
    "kind": "exercise",
    "chapterId": "ch08",
    "chapterLabel": "Глава 8",
    "defaultMinutes": 10,
    "yinYang": {
      "side": "yin",
      "aspect": "support"
    }
  },
  {
    "id": "ch09-metta-friend",
    "title": "Любящая доброта к близкому человеку",
    "kind": "meditation",
    "chapterId": "ch09",
    "chapterLabel": "Глава 9",
    "defaultMinutes": 15
  },
  {
    "id": "ch09-walking-metta",
    "title": "Прогулка с любящей добротой",
    "kind": "informal",
    "chapterId": "ch09",
    "chapterLabel": "Глава 9",
    "defaultMinutes": 5
  },
  {
    "id": "ch10-phrases",
    "title": "Найдите свои фразы любящей доброты",
    "kind": "exercise",
    "chapterId": "ch10",
    "chapterLabel": "Глава 10",
    "defaultMinutes": 10
  },
  {
    "id": "ch10-metta-self",
    "title": "Любящая доброта к себе",
    "kind": "meditation",
    "chapterId": "ch10",
    "chapterLabel": "Глава 10",
    "defaultMinutes": 20,
    "yinYang": {
      "side": "yin",
      "aspect": "support"
    }
  },
  {
    "id": "ch11-voice",
    "title": "Поиск своего голоса сострадания",
    "kind": "exercise",
    "chapterId": "ch11",
    "chapterLabel": "Глава 11",
    "defaultMinutes": 10,
    "yinYang": {
      "side": "yang",
      "aspect": "motivating"
    }
  },
  {
    "id": "ch11-letter",
    "title": "Сострадательное письмо себе",
    "kind": "exercise",
    "chapterId": "ch11",
    "chapterLabel": "Глава 11",
    "defaultMinutes": 10,
    "yinYang": {
      "side": "yang",
      "aspect": "motivating"
    }
  },
  {
    "id": "ch12-accept-body",
    "title": "Принять свое тело с самосостраданием",
    "kind": "exercise",
    "chapterId": "ch12",
    "chapterLabel": "Глава 12",
    "defaultMinutes": 10
  },
  {
    "id": "ch12-body-scan",
    "title": "Сканирование тела с состраданием",
    "kind": "meditation",
    "chapterId": "ch12",
    "chapterLabel": "Глава 12",
    "defaultMinutes": 20
  },
  {
    "id": "ch13-stage",
    "title": "На каком этапе я нахожусь в своей практике самосострадания?",
    "kind": "exercise",
    "chapterId": "ch13",
    "chapterLabel": "Глава 13",
    "defaultMinutes": 10
  },
  {
    "id": "ch13-hot-mess",
    "title": "Быть в раздрае, но относиться к себе с состраданием",
    "kind": "informal",
    "chapterId": "ch13",
    "chapterLabel": "Глава 13",
    "defaultMinutes": 5,
    "yinYang": {
      "side": "yin",
      "aspect": "validation"
    }
  },
  {
    "id": "ch14-values",
    "title": "Поиск наших основных ценностей",
    "kind": "exercise",
    "chapterId": "ch14",
    "chapterLabel": "Глава 14",
    "defaultMinutes": 10,
    "yinYang": {
      "side": "yang",
      "aspect": "providing"
    }
  },
  {
    "id": "ch14-vow",
    "title": "Жизнь с клятвой",
    "kind": "exercise",
    "chapterId": "ch14",
    "chapterLabel": "Глава 14",
    "defaultMinutes": 10,
    "yinYang": {
      "side": "yang",
      "aspect": "motivating"
    }
  },
  {
    "id": "ch14-silver-lining",
    "title": "Нет худа без добра",
    "kind": "exercise",
    "chapterId": "ch14",
    "chapterLabel": "Глава 14",
    "defaultMinutes": 10
  },
  {
    "id": "ch15-giving-receiving",
    "title": "Давать и получать сострадание",
    "kind": "meditation",
    "chapterId": "ch15",
    "chapterLabel": "Глава 15",
    "defaultMinutes": 20
  },
  {
    "id": "ch15-listen",
    "title": "Слушать с состраданием",
    "kind": "informal",
    "chapterId": "ch15",
    "chapterLabel": "Глава 15",
    "defaultMinutes": 5
  },
  {
    "id": "ch16-difficult-emotions",
    "title": "Работа с трудными эмоциями",
    "kind": "informal",
    "chapterId": "ch16",
    "chapterLabel": "Глава 16",
    "defaultMinutes": 5,
    "yinYang": {
      "side": "yin",
      "aspect": "soothing"
    }
  },
  {
    "id": "ch17-core-beliefs",
    "title": "Работа с нашими негативными основополагающими убеждениями",
    "kind": "exercise",
    "chapterId": "ch17",
    "chapterLabel": "Глава 17",
    "defaultMinutes": 10
  },
  {
    "id": "ch17-shame",
    "title": "Работа со стыдом",
    "kind": "informal",
    "chapterId": "ch17",
    "chapterLabel": "Глава 17",
    "defaultMinutes": 5
  },
  {
    "id": "ch18-conflict-break",
    "title": "Перерыв на самосострадание во время конфликтов в отношениях",
    "kind": "informal",
    "chapterId": "ch18",
    "chapterLabel": "Глава 18",
    "defaultMinutes": 5
  },
  {
    "id": "ch18-emotional-needs",
    "title": "Удовлетворение наших эмоциональных потребностей",
    "kind": "exercise",
    "chapterId": "ch18",
    "chapterLabel": "Глава 18",
    "defaultMinutes": 10,
    "yinYang": {
      "side": "yang",
      "aspect": "providing"
    }
  },
  {
    "id": "ch18-compassionate-friend",
    "title": "Сострадающий друг",
    "kind": "meditation",
    "chapterId": "ch18",
    "chapterLabel": "Глава 18",
    "defaultMinutes": 20
  },
  {
    "id": "ch19-stress-matrix",
    "title": "Уменьшение стресса при заботе о ком-то",
    "kind": "exercise",
    "chapterId": "ch19",
    "chapterLabel": "Глава 19",
    "defaultMinutes": 10
  },
  {
    "id": "ch19-equanimity",
    "title": "Сострадание с хладнокровием",
    "kind": "informal",
    "chapterId": "ch19",
    "chapterLabel": "Глава 19",
    "defaultMinutes": 5,
    "yinYang": {
      "side": "yang",
      "aspect": "protection"
    }
  },
  {
    "id": "ch20-unmet-needs",
    "title": "Удовлетворение неудовлетворенных потребностей",
    "kind": "exercise",
    "chapterId": "ch20",
    "chapterLabel": "Глава 20",
    "defaultMinutes": 10,
    "yinYang": {
      "side": "yang",
      "aspect": "providing"
    }
  },
  {
    "id": "ch20-fierce",
    "title": "Яростное сострадание",
    "kind": "exercise",
    "chapterId": "ch20",
    "chapterLabel": "Глава 20",
    "defaultMinutes": 10,
    "yinYang": {
      "side": "yang",
      "aspect": "protection"
    }
  },
  {
    "id": "ch21-forgive-others",
    "title": "Прощение других",
    "kind": "informal",
    "chapterId": "ch21",
    "chapterLabel": "Глава 21",
    "defaultMinutes": 5
  },
  {
    "id": "ch21-forgive-self",
    "title": "Прощение себя",
    "kind": "informal",
    "chapterId": "ch21",
    "chapterLabel": "Глава 21",
    "defaultMinutes": 5
  },
  {
    "id": "ch22-savor-walk",
    "title": "Прогулка «почувствуй и смакуй»",
    "kind": "informal",
    "chapterId": "ch22",
    "chapterLabel": "Глава 22",
    "defaultMinutes": 5
  },
  {
    "id": "ch22-savor-food",
    "title": "Смакование еды",
    "kind": "informal",
    "chapterId": "ch22",
    "chapterLabel": "Глава 22",
    "defaultMinutes": 5
  },
  {
    "id": "ch22-gratitude",
    "title": "Благодарность за большие и маленькие вещи",
    "kind": "exercise",
    "chapterId": "ch22",
    "chapterLabel": "Глава 22",
    "defaultMinutes": 10
  },
  {
    "id": "ch23-how-i-relate",
    "title": "Как я отношусь к моим хорошим качествам?",
    "kind": "exercise",
    "chapterId": "ch23",
    "chapterLabel": "Глава 23",
    "defaultMinutes": 10
  },
  {
    "id": "ch23-appreciate-self",
    "title": "Ценить себя",
    "kind": "exercise",
    "chapterId": "ch23",
    "chapterLabel": "Глава 23",
    "defaultMinutes": 10,
    "yinYang": {
      "side": "yin",
      "aspect": "validation"
    }
  },
  {
    "id": "ch24-remember",
    "title": "Что бы мне хотелось запомнить?",
    "kind": "exercise",
    "chapterId": "ch24",
    "chapterLabel": "Глава 24",
    "defaultMinutes": 10
  }
];
