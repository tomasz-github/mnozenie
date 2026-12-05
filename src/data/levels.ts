import { LevelDefinition, LevelId, ProblemOpRecord, QuestionItem } from '../types/trainer';

export const LEVELS: LevelDefinition[] = [
  {
    id: 1,
    shortTitle: 'Poziom 1',
    title: 'Tabliczka do 100',
    subtitle: '2×2 do 9×9 (bez 1 i 10)',
    description: 'Wszystkie 64 działania z zakresu 2–9. Szybkie zaliczasz od razu, wolniejsze wracają.',
  },
  {
    id: 2,
    shortTitle: 'Poziom 2',
    title: 'Trudne i zapamiętane',
    subtitle: 'Twoje trudne + 5×7, 6×7, 8×7…',
    description: 'Zestaw 12 działań: najpierw mnożenia sprawiające Ci trudność w tym profilu, a reszta z klasycznych trudnych przykładów.',
  },
  {
    id: 3,
    shortTitle: 'Poziom 3',
    title: 'Dzielenie',
    subtitle: 'np. 36 / 6 = ___',
    description: 'Odwrotność tabliczki mnożenia do 100 (bez dzielenia przez 1 i 10 oraz bez wyniku 1 i 10).',
  },
  {
    id: 4,
    shortTitle: 'Poziom 4',
    title: 'Mnożenie ×12 i 11×11',
    subtitle: 'X × 12 oraz 11×11, 11×12',
    description: 'Mnożenie liczb 2–9, 11 i 12 przez 12 oraz 11×11 (bez prostego mnożenia jednocyfrowych przez 11).',
  },
];

function buildLevel1Questions(): QuestionItem[] {
  const items: QuestionItem[] = [];
  for (let a = 2; a <= 9; a++) {
    for (let b = 2; b <= 9; b++) {
      items.push({
        id: `l1-${a}x${b}`,
        levelId: 1,
        left: a,
        right: b,
        operator: 'mul',
        answer: a * b,
      });
    }
  }
  return items;
}

export const DEFAULT_HARD_PAIRS: Array<[number, number]> = [
  [5, 7],
  [6, 7],
  [8, 7],
  [7, 9],
  [6, 8],
  [6, 9],
  [8, 9],
  [7, 7],
  [8, 8],
  [9, 9],
  [9, 7],
  [8, 6],
];

export function buildLevel2ForProfile(problemOps: Record<string, ProblemOpRecord>): QuestionItem[] {
  const TARGET_COUNT = 12;
  const sortedProblems = Object.values(problemOps)
    .filter((rec) => rec.score > 0)
    .sort((a, b) => (b.score !== a.score ? b.score - a.score : b.updatedAt - a.updatedAt))
    .slice(0, TARGET_COUNT);

  const usedKeys = new Set<string>();
  const items: QuestionItem[] = [];

  for (const rec of sortedProblems) {
    const key = `${rec.left}x${rec.right}`;
    usedKeys.add(key);
    items.push({
      id: `l2-${key}`,
      levelId: 2,
      left: rec.left,
      right: rec.right,
      operator: 'mul',
      answer: rec.left * rec.right,
      fromProblemHistory: true,
    });
  }

  for (const [a, b] of DEFAULT_HARD_PAIRS) {
    if (items.length >= TARGET_COUNT) break;
    const key = `${a}x${b}`;
    if (usedKeys.has(key)) continue;
    usedKeys.add(key);
    items.push({
      id: `l2-${key}`,
      levelId: 2,
      left: a,
      right: b,
      operator: 'mul',
      answer: a * b,
      fromProblemHistory: false,
    });
  }

  return items;
}

function buildLevel3Questions(): QuestionItem[] {
  const items: QuestionItem[] = [];
  for (let divisor = 2; divisor <= 9; divisor++) {
    for (let quotient = 2; quotient <= 9; quotient++) {
      const dividend = divisor * quotient;
      items.push({
        id: `l3-${dividend}div${divisor}`,
        levelId: 3,
        left: dividend,
        right: divisor,
        operator: 'div',
        answer: quotient,
      });
    }
  }
  return items;
}

function buildLevel4Questions(): QuestionItem[] {
  const pairs: Array<[number, number]> = [
    [2, 12],
    [12, 3],
    [4, 12],
    [12, 5],
    [6, 12],
    [12, 7],
    [8, 12],
    [12, 9],
    [11, 11],
    [11, 12],
    [12, 12],
  ];

  return pairs.map(([left, right]) => ({
    id: `l4-${left}x${right}`,
    levelId: 4,
    left,
    right,
    operator: 'mul',
    answer: left * right,
  }));
}

export const STATIC_LEVEL_QUESTIONS: Record<1 | 3 | 4, QuestionItem[]> = {
  1: buildLevel1Questions(),
  3: buildLevel3Questions(),
  4: buildLevel4Questions(),
};

export function getQuestionsForLevel(
  levelId: LevelId,
  problemOps: Record<string, ProblemOpRecord>
): QuestionItem[] {
  if (levelId === 2) {
    return buildLevel2ForProfile(problemOps);
  }
  return STATIC_LEVEL_QUESTIONS[levelId];
}

export function formatQuestion(question: QuestionItem): string {
  const symbol = question.operator === 'mul' ? '×' : '/';
  return `${question.left} ${symbol} ${question.right}`;
}

export interface LevelTimeLimits {
  fastMs: number;
  slowMs: number;
  timeoutMs: number;
}

export function getLevelTimeLimits(levelId: LevelId): LevelTimeLimits {
  if (levelId === 4) {
    return {
      fastMs: 10000,
      slowMs: 20000,
      timeoutMs: 30000,
    };
  }
  return {
    fastMs: 7000,
    slowMs: 15000,
    timeoutMs: 20000,
  };
}
