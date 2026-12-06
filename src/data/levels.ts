import { LevelDefinition, LevelId, ProblemOpRecord, QuestionItem } from '../types/trainer';

export const LEVELS: LevelDefinition[] = [
  {
    id: '1A',
    shortTitle: 'Poziom 1A',
    title: 'Tabliczka do 100 (cz. 1)',
    subtitle: '24 działania z zakresu 2–9',
    description: 'Pierwsza część tabliczki mnożenia do 100 (24 działania bez 1 i 10). Rozwiązane w ≤ 7 s są od razu zaliczane.',
  },
  {
    id: '1B',
    shortTitle: 'Poziom 1B',
    title: 'Tabliczka do 100 (cz. 2)',
    subtitle: '24 działania z zakresu 2–9',
    description: 'Druga część tabliczki mnożenia do 100 (24 kolejne działania bez 1 i 10).',
  },
  {
    id: '1C',
    shortTitle: 'Poziom 1C',
    title: 'Tabliczka do 100 (cz. 3)',
    subtitle: '16 działań z zakresu 2–9',
    description: 'Trzecia, ostatnia część tabliczki mnożenia do 100 (pozostałych 16 działań bez 1 i 10).',
  },
  {
    id: '2',
    shortTitle: 'Poziom 2',
    title: 'Trudne i zapamiętane',
    subtitle: '4×8, 6×7, 6×9, 7×8, 7×9, 8×9 (oba warianty)',
    description: 'Zestaw 12 działań: najpierw mnożenia sprawiające Ci trudność w tym profilu, a reszta z obu wariantów par 4×8, 6×7, 6×9, 7×8, 7×9 i 8×9.',
  },
  {
    id: '3A',
    shortTitle: 'Poziom 3A',
    title: 'Dzielenie (cz. 1)',
    subtitle: '24 działania, np. 36 / 6',
    description: 'Pierwsza część dzielenia w zakresie tabliczki do 100 (24 działania bez 1 i 10).',
  },
  {
    id: '3B',
    shortTitle: 'Poziom 3B',
    title: 'Dzielenie (cz. 2)',
    subtitle: '24 działania z zakresu 2–9',
    description: 'Druga część dzielenia w zakresie tabliczki do 100 (24 kolejne działania bez 1 i 10).',
  },
  {
    id: '3C',
    shortTitle: 'Poziom 3C',
    title: 'Dzielenie (cz. 3)',
    subtitle: '16 działań z zakresu 2–9',
    description: 'Trzecia, ostatnia część dzielenia w zakresie tabliczki do 100 (pozostałych 16 działań bez 1 i 10).',
  },
  {
    id: '4',
    shortTitle: 'Poziom 4',
    title: 'Mnożenie ×12 i 11×11',
    subtitle: 'X × 12 oraz 11×11, 11×12',
    description: 'Mnożenie liczb 2–9, 11 i 12 przez 12 oraz 11×11 (bez prostego mnożenia jednocyfrowych przez 11).',
  },
];

function deterministicShuffle<T>(items: T[], seed: number): T[] {
  const arr = [...items];
  let state = seed >>> 0;
  const nextRand = () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(nextRand() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function buildAllMultiplicationPairs(): Array<[number, number]> {
  const pairs: Array<[number, number]> = [];
  for (let a = 2; a <= 9; a++) {
    for (let b = 2; b <= 9; b++) {
      pairs.push([a, b]);
    }
  }
  return deterministicShuffle(pairs, 20261206);
}

const SHUFFLED_MUL_PAIRS = buildAllMultiplicationPairs();

function buildLevel1Part(part: '1A' | '1B' | '1C', start: number, end: number): QuestionItem[] {
  return SHUFFLED_MUL_PAIRS.slice(start, end).map(([a, b]) => ({
    id: `l1-${a}x${b}`,
    levelId: part,
    left: a,
    right: b,
    operator: 'mul',
    answer: a * b,
  }));
}

export const DEFAULT_HARD_PAIRS: Array<[number, number]> = [
  [4, 8],
  [8, 4],
  [6, 7],
  [7, 6],
  [6, 9],
  [9, 6],
  [7, 8],
  [8, 7],
  [7, 9],
  [9, 7],
  [8, 9],
  [9, 8],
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
      levelId: '2',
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
      levelId: '2',
      left: a,
      right: b,
      operator: 'mul',
      answer: a * b,
      fromProblemHistory: false,
    });
  }

  return items;
}

function buildAllDivisionPairs(): Array<[number, number]> {
  const pairs: Array<[number, number]> = [];
  for (let divisor = 2; divisor <= 9; divisor++) {
    for (let quotient = 2; quotient <= 9; quotient++) {
      pairs.push([divisor, quotient]);
    }
  }
  return deterministicShuffle(pairs, 20261209);
}

const SHUFFLED_DIV_PAIRS = buildAllDivisionPairs();

function buildLevel3Part(part: '3A' | '3B' | '3C', start: number, end: number): QuestionItem[] {
  return SHUFFLED_DIV_PAIRS.slice(start, end).map(([divisor, quotient]) => {
    const dividend = divisor * quotient;
    return {
      id: `l3-${dividend}div${divisor}`,
      levelId: part,
      left: dividend,
      right: divisor,
      operator: 'div',
      answer: quotient,
    };
  });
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
    levelId: '4',
    left,
    right,
    operator: 'mul',
    answer: left * right,
  }));
}

export const STATIC_LEVEL_QUESTIONS: Record<Exclude<LevelId, '2'>, QuestionItem[]> = {
  '1A': buildLevel1Part('1A', 0, 24),
  '1B': buildLevel1Part('1B', 24, 48),
  '1C': buildLevel1Part('1C', 48, 64),
  '3A': buildLevel3Part('3A', 0, 24),
  '3B': buildLevel3Part('3B', 24, 48),
  '3C': buildLevel3Part('3C', 48, 64),
  '4': buildLevel4Questions(),
};

export function getQuestionsForLevel(
  levelId: LevelId,
  problemOps: Record<string, ProblemOpRecord>
): QuestionItem[] {
  if (levelId === '2') {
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
  if (levelId === '4') {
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
