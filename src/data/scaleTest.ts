export interface ScaleQuestion {
  id: number;
  text: string;
  reversed: boolean;
  subscale: 'kindness' | 'commonHumanity' | 'mindfulness';
}

export const SCALE_QUESTIONS: ScaleQuestion[] = [
  // Прямые утверждения (1–6)
  {
    id: 1,
    text: 'Я пытаюсь понимающе и терпеливо относиться к тем аспектам моего характера, которые мне не нравятся.',
    reversed: false,
    subscale: 'kindness',
  },
  {
    id: 2,
    text: 'Когда случается что-то неприятное, я стараюсь составить уравновешенное представление о ситуации.',
    reversed: false,
    subscale: 'mindfulness',
  },
  {
    id: 3,
    text: 'Я стараюсь относиться к своим неудачам как к части человеческой жизни.',
    reversed: false,
    subscale: 'commonHumanity',
  },
  {
    id: 4,
    text: 'Во время тяжелых периодов в жизни я даю себе заботу и нежность, в которых нуждаюсь.',
    reversed: false,
    subscale: 'kindness',
  },
  {
    id: 5,
    text: 'Когда что-то меня расстраивает, я стараюсь держать эмоции под контролем.',
    reversed: false,
    subscale: 'mindfulness',
  },
  {
    id: 6,
    text: 'Когда я чувствую себя несостоявшимся или некомпетентным, я напоминаю себе, что большинство людей иногда себя так чувствуют.',
    reversed: false,
    subscale: 'commonHumanity',
  },
  // Обратные утверждения (7–12) — при подсчёте балл инвертируется (6 - raw)
  {
    id: 7,
    text: 'Когда у меня не получается что-то, что для меня важно, я чувствую себя несостоявшимся.',
    reversed: true,
    subscale: 'mindfulness',
  },
  {
    id: 8,
    text: 'Когда мне плохо, мне кажется, что большинство других людей счастливее меня.',
    reversed: true,
    subscale: 'commonHumanity',
  },
  {
    id: 9,
    text: 'Когда у меня не получается что-то, что для меня важно, мне кажется, что это у меня одного ничего не получается.',
    reversed: true,
    subscale: 'commonHumanity',
  },
  {
    id: 10,
    text: 'Когда мне плохо, я зацикливаюсь на всем, что мне не нравится в ситуации, и только об этом и думаю.',
    reversed: true,
    subscale: 'mindfulness',
  },
  {
    id: 11,
    text: 'Я неодобрительно отношусь к своим недостаткам и несовершенствам и осуждаю себя за них.',
    reversed: true,
    subscale: 'kindness',
  },
  {
    id: 12,
    text: 'Я нетерпим по отношению к аспектам моего характера, которые мне не нравятся.',
    reversed: true,
    subscale: 'kindness',
  },
];

export const SCALE_LABELS = [
  { value: 1, label: 'Почти никогда' },
  { value: 2, label: 'Редко' },
  { value: 3, label: 'Иногда' },
  { value: 4, label: 'Часто' },
  { value: 5, label: 'Почти всегда' },
];
