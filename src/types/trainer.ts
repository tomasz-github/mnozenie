export type LevelId = '1A' | '1B' | '1C' | '2' | '3A' | '3B' | '3C' | '4';

export const LEVEL_IDS: LevelId[] = ['1A', '1B', '1C', '2', '3A', '3B', '3C', '4'];

export type OperationType = 'mul' | 'div';

export const ALPHABET_PROFILES = [
  'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M',
  'N', 'O', 'P', 'Q', 'R', 'S', 'T', 'U', 'V', 'W', 'X', 'Y', 'Z',
] as const;

export type ProfileId = (typeof ALPHABET_PROFILES)[number];

export interface QuestionItem {
  id: string;
  levelId: LevelId;
  left: number;
  right: number;
  operator: OperationType;
  answer: number;
  fromProblemHistory?: boolean;
}

export interface ProblemOpRecord {
  key: string; // e.g. "4x9"
  left: number;
  right: number;
  score: number;
  mistakes: number;
  slowCount: number;
  updatedAt: number;
}

export type CardStatus = 'new' | 'review' | 'mastered';

export type AnswerSpeedTier = 'fast' | 'medium' | 'slow' | 'wrong' | 'timeout';

export interface CardProgress {
  questionId: string;
  status: CardStatus;
  repeatsRemaining: number;
  cooldown: number;
  attempts: number;
  correctCount: number;
  wrongCount: number;
  lastTimeMs: number | null;
  bestTimeMs: number | null;
  lastTier: AnswerSpeedTier | null;
}

export interface AnswerLogEntry {
  id: string;
  question: QuestionItem;
  userAnswer: number | null;
  isCorrect: boolean;
  timeMs: number;
  tier: AnswerSpeedTier;
  repeatsAfter: number;
  timestamp: number;
}

export interface FeedbackState {
  question: QuestionItem;
  userAnswer: number;
  isCorrect: boolean;
  timeMs: number;
  tier: AnswerSpeedTier;
  repeatsAfter: number;
  justMastered: boolean;
  slowThresholdMs: number;
}

export interface LevelDefinition {
  id: LevelId;
  shortTitle: string;
  title: string;
  subtitle: string;
  description: string;
}
