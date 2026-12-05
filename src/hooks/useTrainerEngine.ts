import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getLevelTimeLimits, getQuestionsForLevel } from '../data/levels';
import {
  ALPHABET_PROFILES,
  AnswerLogEntry,
  AnswerSpeedTier,
  CardProgress,
  CardStatus,
  FeedbackState,
  LevelId,
  ProblemOpRecord,
  ProfileId,
  QuestionItem,
} from '../types/trainer';
import {
  deleteProfileCookiePayload,
  hasSavedProfileCookie,
  loadActiveProfileCookie,
  readProfileCookiePayload,
  saveActiveProfileCookie,
  writeProfileCookiePayload,
} from '../utils/cookieStorage';
import { playTimeoutBeep, unlockAudio } from '../utils/sound';

export interface TimeoutNotice {
  question: QuestionItem;
  timeoutSeconds: number;
  id: string;
}

interface ProfileState {
  activeLevel: LevelId;
  problemOps: Record<string, ProblemOpRecord>;
  progressByLevel: Record<LevelId, Record<string, CardProgress>>;
  historyByLevel: Record<LevelId, AnswerLogEntry[]>;
}

const STATUS_TO_CODE: Record<CardStatus, number> = { new: 0, review: 1, mastered: 2 };
const CODE_TO_STATUS: Record<number, CardStatus> = { 0: 'new', 1: 'review', 2: 'mastered' };

const TIER_TO_CODE: Record<AnswerSpeedTier, number> = {
  fast: 0,
  medium: 1,
  slow: 2,
  wrong: 3,
  timeout: 4,
};
const CODE_TO_TIER: Record<number, AnswerSpeedTier> = {
  0: 'fast',
  1: 'medium',
  2: 'slow',
  3: 'wrong',
  4: 'timeout',
};

type CompactCardTuple = [number, number, number, number, number, number, number]; // [statusCode, repeats, bestMs, wrongCount, attempts, lastTimeMs, lastTierCode]
type CompactProblemTuple = [number, number, number, number, number, number]; // [left, right, score, mistakes, slowCount, updatedAt]
type CompactHistoryTuple = [string, number | null, number, number, number, number]; // [qId, userAns, isCorrect, timeMs, tierCode, ts]

interface CompactProfilePayload {
  v: 1;
  l: LevelId;
  p: Record<string, CompactCardTuple>;
  m: CompactProblemTuple[];
  h: Record<string, CompactHistoryTuple[]>;
}

function createEmptyCard(questionId: string): CardProgress {
  return {
    questionId,
    status: 'new',
    repeatsRemaining: 1,
    cooldown: 0,
    attempts: 0,
    correctCount: 0,
    wrongCount: 0,
    lastTimeMs: null,
    bestTimeMs: null,
    lastTier: null,
  };
}

function createInitialProgressForQuestions(questions: QuestionItem[]): Record<string, CardProgress> {
  const map: Record<string, CardProgress> = {};
  for (const q of questions) {
    map[q.id] = createEmptyCard(q.id);
  }
  return map;
}

function createDefaultProfileState(): ProfileState {
  const problemOps: Record<string, ProblemOpRecord> = {};
  return {
    activeLevel: 1,
    problemOps,
    progressByLevel: {
      1: createInitialProgressForQuestions(getQuestionsForLevel(1, problemOps)),
      2: createInitialProgressForQuestions(getQuestionsForLevel(2, problemOps)),
      3: createInitialProgressForQuestions(getQuestionsForLevel(3, problemOps)),
      4: createInitialProgressForQuestions(getQuestionsForLevel(4, problemOps)),
    },
    historyByLevel: {
      1: [],
      2: [],
      3: [],
      4: [],
    },
  };
}

function parseQuestionFromId(qId: string, levelId: LevelId, problemOps: Record<string, ProblemOpRecord>): QuestionItem | null {
  const levelQuestions = getQuestionsForLevel(levelId, problemOps);
  const found = levelQuestions.find((q) => q.id === qId);
  if (found) return found;

  // Reconstruct l2-AxB if it graduated out of problemOps but remains in session or history
  if (levelId === 2 && qId.startsWith('l2-')) {
    const [aStr, bStr] = qId.slice(3).split('x');
    const left = Number.parseInt(aStr, 10);
    const right = Number.parseInt(bStr, 10);
    if (!Number.isNaN(left) && !Number.isNaN(right)) {
      const key = `${left}x${right}`;
      return {
        id: qId,
        levelId: 2,
        left,
        right,
        operator: 'mul',
        answer: left * right,
        fromProblemHistory: Boolean(problemOps[key]?.score),
      };
    }
  }
  return null;
}

function serializeProfileState(state: ProfileState): string {
  const compactCards: Record<string, CompactCardTuple> = {};
  for (const lvl of [1, 2, 3, 4] as LevelId[]) {
    for (const card of Object.values(state.progressByLevel[lvl])) {
      if (card.attempts === 0 && card.status === 'new') continue;
      compactCards[card.questionId] = [
        STATUS_TO_CODE[card.status],
        card.repeatsRemaining,
        card.bestTimeMs ?? -1,
        card.wrongCount,
        card.attempts,
        card.lastTimeMs ?? -1,
        card.lastTier ? TIER_TO_CODE[card.lastTier] : -1,
      ];
    }
  }

  const compactProblems: CompactProblemTuple[] = Object.values(state.problemOps)
    .filter((rec) => rec.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 24)
    .map((rec) => [rec.left, rec.right, rec.score, rec.mistakes, rec.slowCount, rec.updatedAt]);

  const compactHistory: Record<string, CompactHistoryTuple[]> = {};
  for (const lvl of [1, 2, 3, 4] as LevelId[]) {
    const entries = state.historyByLevel[lvl].slice(0, 10);
    if (entries.length > 0) {
      compactHistory[String(lvl)] = entries.map((e) => [
        e.question.id,
        e.userAnswer,
        e.isCorrect ? 1 : 0,
        e.timeMs,
        TIER_TO_CODE[e.tier],
        e.timestamp,
      ]);
    }
  }

  const payload: CompactProfilePayload = {
    v: 1,
    l: state.activeLevel,
    p: compactCards,
    m: compactProblems,
    h: compactHistory,
  };

  return JSON.stringify(payload);
}

function loadProfileState(profileId: ProfileId): ProfileState {
  try {
    const raw = readProfileCookiePayload(profileId);
    if (!raw) return createDefaultProfileState();
    const parsed = JSON.parse(raw) as Partial<CompactProfilePayload>;
    if (parsed.v !== 1) return createDefaultProfileState();

    const problemOps: Record<string, ProblemOpRecord> = {};
    if (Array.isArray(parsed.m)) {
      for (const tuple of parsed.m) {
        const [left, right, score, mistakes, slowCount, updatedAt] = tuple;
        if (typeof left === 'number' && typeof right === 'number' && score > 0) {
          const key = `${left}x${right}`;
          problemOps[key] = {
            key,
            left,
            right,
            score,
            mistakes: mistakes ?? 0,
            slowCount: slowCount ?? 0,
            updatedAt: updatedAt ?? Date.now(),
          };
        }
      }
    }

    const progressByLevel: Record<LevelId, Record<string, CardProgress>> = {
      1: createInitialProgressForQuestions(getQuestionsForLevel(1, problemOps)),
      2: createInitialProgressForQuestions(getQuestionsForLevel(2, problemOps)),
      3: createInitialProgressForQuestions(getQuestionsForLevel(3, problemOps)),
      4: createInitialProgressForQuestions(getQuestionsForLevel(4, problemOps)),
    };

    if (parsed.p && typeof parsed.p === 'object') {
      for (const lvl of [1, 2, 3, 4] as LevelId[]) {
        for (const qId of Object.keys(progressByLevel[lvl])) {
          const tuple = parsed.p[qId];
          if (!Array.isArray(tuple)) continue;
          const [statusCode, repeats, bestMs, wrongCount, attempts, lastMs, lastTierCode] = tuple;
          progressByLevel[lvl][qId] = {
            questionId: qId,
            status: CODE_TO_STATUS[statusCode] ?? 'new',
            repeatsRemaining: typeof repeats === 'number' ? repeats : 1,
            cooldown: 0,
            attempts: attempts ?? 0,
            correctCount: Math.max(0, (attempts ?? 0) - (wrongCount ?? 0)),
            wrongCount: wrongCount ?? 0,
            lastTimeMs: lastMs >= 0 ? lastMs : null,
            bestTimeMs: bestMs >= 0 ? bestMs : null,
            lastTier: lastTierCode >= 0 ? (CODE_TO_TIER[lastTierCode] ?? null) : null,
          };
        }
      }
    }

    const historyByLevel: Record<LevelId, AnswerLogEntry[]> = { 1: [], 2: [], 3: [], 4: [] };
    if (parsed.h && typeof parsed.h === 'object') {
      for (const lvl of [1, 2, 3, 4] as LevelId[]) {
        const list = parsed.h[String(lvl)];
        if (!Array.isArray(list)) continue;
        const reconstructed: AnswerLogEntry[] = [];
        for (const tuple of list) {
          const [qId, userAnswer, isCorrectFlag, timeMs, tierCode, ts] = tuple;
          const question = parseQuestionFromId(qId, lvl, problemOps);
          if (!question) continue;
          reconstructed.push({
            id: `${ts}-${qId}`,
            question,
            userAnswer,
            isCorrect: isCorrectFlag === 1,
            timeMs,
            tier: CODE_TO_TIER[tierCode] ?? 'wrong',
            repeatsAfter: 0,
            timestamp: ts,
          });
        }
        historyByLevel[lvl] = reconstructed;
      }
    }

    return {
      activeLevel: parsed.l && [1, 2, 3, 4].includes(parsed.l) ? parsed.l : 1,
      problemOps,
      progressByLevel,
      historyByLevel,
    };
  } catch {
    return createDefaultProfileState();
  }
}

function pickNextQuestion(
  questions: QuestionItem[],
  progressMap: Record<string, CardProgress>,
  excludeId?: string
): QuestionItem | null {
  const activeQuestions = questions.filter((q) => progressMap[q.id]?.status !== 'mastered');
  if (activeQuestions.length === 0) return null;

  const nonExcluded = activeQuestions.filter((q) => q.id !== excludeId);
  const pool = nonExcluded.length > 0 ? nonExcluded : activeQuestions;

  const dueReviews = pool.filter((q) => {
    const p = progressMap[q.id];
    return p && p.status === 'review' && p.cooldown <= 0;
  });
  if (dueReviews.length > 0) {
    return dueReviews[Math.floor(Math.random() * dueReviews.length)];
  }

  const newItems = pool.filter((q) => progressMap[q.id]?.status === 'new');
  if (newItems.length > 0) {
    return newItems[Math.floor(Math.random() * newItems.length)];
  }

  const sortedReviews = [...pool].sort(
    (a, b) => (progressMap[a.id]?.cooldown ?? 0) - (progressMap[b.id]?.cooldown ?? 0)
  );
  const lowestCooldown = progressMap[sortedReviews[0].id]?.cooldown ?? 0;
  const candidates = sortedReviews.filter((q) => (progressMap[q.id]?.cooldown ?? 0) === lowestCooldown);
  return candidates[Math.floor(Math.random() * candidates.length)];
}

function computeSavedProfilesMap(): Record<ProfileId, boolean> {
  const map = {} as Record<ProfileId, boolean>;
  for (const id of ALPHABET_PROFILES) {
    map[id] = hasSavedProfileCookie(id);
  }
  return map;
}

export function useTrainerEngine(isPausedForView: boolean) {
  const [activeProfile, setActiveProfile] = useState<ProfileId>(() => loadActiveProfileCookie());
  const [state, setState] = useState<ProfileState>(() => loadProfileState(loadActiveProfileCookie()));
  const [savedProfilesMap, setSavedProfilesMap] = useState<Record<ProfileId, boolean>>(() =>
    computeSavedProfilesMap()
  );
  const [currentQuestion, setCurrentQuestion] = useState<QuestionItem | null>(() => {
    const initialProfile = loadActiveProfileCookie();
    const initial = loadProfileState(initialProfile);
    const questions = getQuestionsForLevel(initial.activeLevel, initial.problemOps);
    return pickNextQuestion(questions, initial.progressByLevel[initial.activeLevel]);
  });
  const [inputValue, setInputValue] = useState<string>('');
  const [feedback, setFeedback] = useState<FeedbackState | null>(null);
  const [timeoutNotice, setTimeoutNotice] = useState<TimeoutNotice | null>(null);
  const [elapsedMs, setElapsedMs] = useState<number>(0);
  const [isManualPause, setIsManualPause] = useState<boolean>(false);

  const accumulatedMsRef = useRef<number>(0);
  const segmentStartRef = useRef<number | null>(performance.now());
  const autoAdvanceTimerRef = useRef<number | null>(null);
  const timeoutNoticeTimerRef = useRef<number | null>(null);
  const timeoutHandledForQuestionRef = useRef<boolean>(false);
  const inputValueRef = useRef<string>('');
  const feedbackLockRef = useRef<boolean>(false);

  const activeTimeLimits = useMemo(() => getLevelTimeLimits(state.activeLevel), [state.activeLevel]);
  const isTimerPaused = isPausedForView || isManualPause || feedback !== null || currentQuestion === null;

  // Persist current profile to browser cookies whenever its state updates
  const hasInteractedRef = useRef<boolean>(false);
  useEffect(() => {
    if (!hasInteractedRef.current && !hasSavedProfileCookie(activeProfile)) {
      return;
    }
    const payload = serializeProfileState(state);
    writeProfileCookiePayload(activeProfile, payload);
    setSavedProfilesMap((prev) => (prev[activeProfile] ? prev : { ...prev, [activeProfile]: true }));
  }, [activeProfile, state]);

  const clearAutoAdvance = useCallback(() => {
    if (autoAdvanceTimerRef.current !== null) {
      window.clearTimeout(autoAdvanceTimerRef.current);
      autoAdvanceTimerRef.current = null;
    }
  }, []);

  const clearTimeoutNotice = useCallback(() => {
    if (timeoutNoticeTimerRef.current !== null) {
      window.clearTimeout(timeoutNoticeTimerRef.current);
      timeoutNoticeTimerRef.current = null;
    }
    setTimeoutNotice(null);
  }, []);

  const startFreshTimer = useCallback(() => {
    accumulatedMsRef.current = 0;
    segmentStartRef.current = performance.now();
    timeoutHandledForQuestionRef.current = false;
    setElapsedMs(0);
  }, []);

  const advanceToNext = useCallback(
    (
      levelOverride?: LevelId,
      progressOverride?: Record<string, CardProgress>,
      problemOpsOverride?: Record<string, ProblemOpRecord>,
      excludeId?: string
    ) => {
      clearAutoAdvance();
      const targetLevel = levelOverride ?? state.activeLevel;
      const targetProgress = progressOverride ?? state.progressByLevel[targetLevel];
      const targetProblems = problemOpsOverride ?? state.problemOps;

      let questions = getQuestionsForLevel(targetLevel, targetProblems);
      if (targetLevel === 2) {
        // Keep active Level 2 session deck aligned with targetProgress keys
        const deck: QuestionItem[] = [];
        for (const qId of Object.keys(targetProgress)) {
          const parsed = parseQuestionFromId(qId, 2, targetProblems);
          if (parsed) deck.push(parsed);
        }
        if (deck.length > 0) questions = deck;
      }

      const next = pickNextQuestion(questions, targetProgress, excludeId);
      inputValueRef.current = '';
      feedbackLockRef.current = false;
      setCurrentQuestion(next);
      setInputValue('');
      setFeedback(null);
      setIsManualPause(false);
      startFreshTimer();
    },
    [clearAutoAdvance, startFreshTimer, state.activeLevel, state.problemOps, state.progressByLevel]
  );

  // Sync problem multiplication into Level 2 and update problemOps map
  const applyProblemUpdate = useCallback(
    (
      prevProblemOps: Record<string, ProblemOpRecord>,
      prevLevel2Progress: Record<string, CardProgress>,
      question: QuestionItem,
      tier: AnswerSpeedTier,
      nowTs: number
    ): {
      nextProblemOps: Record<string, ProblemOpRecord>;
      nextLevel2Progress: Record<string, CardProgress>;
    } => {
      if (question.operator !== 'mul') {
        return { nextProblemOps: prevProblemOps, nextLevel2Progress: prevLevel2Progress };
      }

      const key = `${question.left}x${question.right}`;
      const existingRec = prevProblemOps[key];
      const nextProblemOps = { ...prevProblemOps };

      if (tier === 'wrong' || tier === 'timeout') {
        const prevScore = existingRec?.score ?? 0;
        nextProblemOps[key] = {
          key,
          left: question.left,
          right: question.right,
          score: Math.min(15, prevScore + 3),
          mistakes: (existingRec?.mistakes ?? 0) + 1,
          slowCount: existingRec?.slowCount ?? 0,
          updatedAt: nowTs,
        };
      } else if (tier === 'slow') {
        const prevScore = existingRec?.score ?? 0;
        nextProblemOps[key] = {
          key,
          left: question.left,
          right: question.right,
          score: Math.min(15, prevScore + 2),
          mistakes: existingRec?.mistakes ?? 0,
          slowCount: (existingRec?.slowCount ?? 0) + 1,
          updatedAt: nowTs,
        };
      } else if (tier === 'medium') {
        const prevScore = existingRec?.score ?? 0;
        nextProblemOps[key] = {
          key,
          left: question.left,
          right: question.right,
          score: Math.min(15, prevScore + 1),
          mistakes: existingRec?.mistakes ?? 0,
          slowCount: (existingRec?.slowCount ?? 0) + 1,
          updatedAt: nowTs,
        };
      } else if (tier === 'fast' && existingRec) {
        const reduced = Math.max(0, existingRec.score - 1);
        if (reduced === 0) {
          delete nextProblemOps[key];
        } else {
          nextProblemOps[key] = {
            ...existingRec,
            score: reduced,
            updatedAt: nowTs,
          };
        }
      }

      // Rebuild Level 2 progress map for current Level 2 question list, preserving existing Level 2 progress
      const updatedLevel2Questions = getQuestionsForLevel(2, nextProblemOps);
      const nextLevel2Progress: Record<string, CardProgress> = {};
      for (const q2 of updatedLevel2Questions) {
        nextLevel2Progress[q2.id] = prevLevel2Progress[q2.id] ?? createEmptyCard(q2.id);
      }

      // If a problem op from Level 1/4 just triggered in Level 1/4, ensure its Level 2 card is marked for practice if previously mastered
      if (question.levelId !== 2 && (tier === 'wrong' || tier === 'timeout' || tier === 'slow' || tier === 'medium')) {
        const l2Id = `l2-${key}`;
        if (nextLevel2Progress[l2Id] && nextLevel2Progress[l2Id].status === 'mastered') {
          nextLevel2Progress[l2Id] = {
            ...nextLevel2Progress[l2Id],
            status: 'review',
            repeatsRemaining: tier === 'medium' ? 1 : 3,
            cooldown: 0,
          };
        }
      }

      return { nextProblemOps, nextLevel2Progress };
    },
    []
  );

  const handleTimeout = useCallback(() => {
    if (!currentQuestion || feedback !== null || isManualPause || timeoutHandledForQuestionRef.current) return;
    timeoutHandledForQuestionRef.current = true;
    hasInteractedRef.current = true;

    playTimeoutBeep();

    const activeLevel = state.activeLevel;
    const limits = getLevelTimeLimits(activeLevel);
    const currentProgressMap = state.progressByLevel[activeLevel];
    const existing = currentProgressMap[currentQuestion.id] ?? createEmptyCard(currentQuestion.id);

    const nextProgressMap: Record<string, CardProgress> = {};
    for (const [qId, card] of Object.entries(currentProgressMap)) {
      if (qId === currentQuestion.id) continue;
      nextProgressMap[qId] =
        card.status === 'review' && card.cooldown > 0
          ? { ...card, cooldown: Math.max(0, card.cooldown - 1) }
          : card;
    }

    const updatedCard: CardProgress = {
      ...existing,
      status: 'review',
      repeatsRemaining: 3,
      cooldown: 3,
      attempts: existing.attempts + 1,
      wrongCount: existing.wrongCount + 1,
      lastTimeMs: limits.timeoutMs,
      lastTier: 'timeout',
    };
    nextProgressMap[currentQuestion.id] = updatedCard;

    const nowTs = Date.now();
    const { nextProblemOps, nextLevel2Progress } = applyProblemUpdate(
      state.problemOps,
      activeLevel === 2 ? nextProgressMap : state.progressByLevel[2],
      currentQuestion,
      'timeout',
      nowTs
    );

    const finalProgressByLevel: Record<LevelId, Record<string, CardProgress>> = {
      ...state.progressByLevel,
      [activeLevel]: nextProgressMap,
    };
    if (activeLevel !== 2) {
      finalProgressByLevel[2] = nextLevel2Progress;
    } else {
      // Keep active question in Level 2 even if Level 2 list shifted
      finalProgressByLevel[2] = {
        ...nextLevel2Progress,
        [currentQuestion.id]: updatedCard,
      };
    }

    const logEntry: AnswerLogEntry = {
      id: `${nowTs}-${Math.random().toString(36).slice(2, 7)}`,
      question: currentQuestion,
      userAnswer: null,
      isCorrect: false,
      timeMs: limits.timeoutMs,
      tier: 'timeout',
      repeatsAfter: 3,
      timestamp: nowTs,
    };

    setState((prev) => ({
      ...prev,
      problemOps: nextProblemOps,
      progressByLevel: finalProgressByLevel,
      historyByLevel: {
        ...prev.historyByLevel,
        [activeLevel]: [logEntry, ...prev.historyByLevel[activeLevel]].slice(0, 30),
      },
    }));

    if (timeoutNoticeTimerRef.current !== null) {
      window.clearTimeout(timeoutNoticeTimerRef.current);
    }
    setTimeoutNotice({
      question: currentQuestion,
      timeoutSeconds: Math.round(limits.timeoutMs / 1000),
      id: logEntry.id,
    });
    timeoutNoticeTimerRef.current = window.setTimeout(() => {
      setTimeoutNotice(null);
      timeoutNoticeTimerRef.current = null;
    }, 3200);

    advanceToNext(activeLevel, finalProgressByLevel[activeLevel], nextProblemOps, currentQuestion.id);
  }, [
    advanceToNext,
    applyProblemUpdate,
    currentQuestion,
    feedback,
    isManualPause,
    state.activeLevel,
    state.problemOps,
    state.progressByLevel,
  ]);

  useEffect(() => {
    if (isTimerPaused) {
      if (segmentStartRef.current !== null) {
        accumulatedMsRef.current += performance.now() - segmentStartRef.current;
        segmentStartRef.current = null;
        setElapsedMs(accumulatedMsRef.current);
      }
      return;
    }

    if (segmentStartRef.current === null) {
      segmentStartRef.current = performance.now();
    }

    let rafId = 0;
    const tick = () => {
      if (segmentStartRef.current !== null) {
        const currentElapsed = accumulatedMsRef.current + (performance.now() - segmentStartRef.current);
        if (currentElapsed >= activeTimeLimits.timeoutMs) {
          setElapsedMs(activeTimeLimits.timeoutMs);
          handleTimeout();
          return;
        }
        setElapsedMs(currentElapsed);
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
    };
  }, [activeTimeLimits.timeoutMs, handleTimeout, isTimerPaused]);

  const selectProfile = useCallback(
    (profileId: ProfileId) => {
      unlockAudio();
      clearAutoAdvance();
      clearTimeoutNotice();
      saveActiveProfileCookie(profileId);
      const loaded = loadProfileState(profileId);
      hasInteractedRef.current = hasSavedProfileCookie(profileId);
      setActiveProfile(profileId);
      setState(loaded);
      const questions = getQuestionsForLevel(loaded.activeLevel, loaded.problemOps);
      const next = pickNextQuestion(questions, loaded.progressByLevel[loaded.activeLevel]);
      inputValueRef.current = '';
      feedbackLockRef.current = false;
      setCurrentQuestion(next);
      setInputValue('');
      setFeedback(null);
      setIsManualPause(false);
      startFreshTimer();
    },
    [clearAutoAdvance, clearTimeoutNotice, startFreshTimer]
  );

  const resetProfile = useCallback(
    (profileId: ProfileId) => {
      unlockAudio();
      clearAutoAdvance();
      clearTimeoutNotice();
      deleteProfileCookiePayload(profileId);
      setSavedProfilesMap((prev) => ({ ...prev, [profileId]: false }));

      if (profileId === activeProfile) {
        hasInteractedRef.current = false;
        const fresh = createDefaultProfileState();
        setState(fresh);
        const questions = getQuestionsForLevel(fresh.activeLevel, fresh.problemOps);
        const next = pickNextQuestion(questions, fresh.progressByLevel[fresh.activeLevel]);
        inputValueRef.current = '';
        feedbackLockRef.current = false;
        setCurrentQuestion(next);
        setInputValue('');
        setFeedback(null);
        setIsManualPause(false);
        startFreshTimer();
      }
    },
    [activeProfile, clearAutoAdvance, clearTimeoutNotice, startFreshTimer]
  );

  const selectLevel = useCallback(
    (levelId: LevelId) => {
      unlockAudio();
      clearAutoAdvance();
      clearTimeoutNotice();
      hasInteractedRef.current = true;
      setState((prev) => ({ ...prev, activeLevel: levelId }));
      let questions = getQuestionsForLevel(levelId, state.problemOps);
      if (levelId === 2) {
        const deck: QuestionItem[] = [];
        for (const qId of Object.keys(state.progressByLevel[2])) {
          const parsed = parseQuestionFromId(qId, 2, state.problemOps);
          if (parsed) deck.push(parsed);
        }
        if (deck.length > 0) questions = deck;
      }
      const next = pickNextQuestion(questions, state.progressByLevel[levelId]);
      inputValueRef.current = '';
      feedbackLockRef.current = false;
      setCurrentQuestion(next);
      setInputValue('');
      setFeedback(null);
      setIsManualPause(false);
      startFreshTimer();
    },
    [clearAutoAdvance, clearTimeoutNotice, startFreshTimer, state.problemOps, state.progressByLevel]
  );

  const resetLevel = useCallback(
    (levelId: LevelId) => {
      unlockAudio();
      clearAutoAdvance();
      clearTimeoutNotice();
      hasInteractedRef.current = true;
      const freshQuestions = getQuestionsForLevel(levelId, state.problemOps);
      const freshProgress = createInitialProgressForQuestions(freshQuestions);
      setState((prev) => ({
        ...prev,
        progressByLevel: {
          ...prev.progressByLevel,
          [levelId]: freshProgress,
        },
        historyByLevel: {
          ...prev.historyByLevel,
          [levelId]: [],
        },
      }));
      if (levelId === state.activeLevel) {
        const next = pickNextQuestion(freshQuestions, freshProgress);
        inputValueRef.current = '';
        feedbackLockRef.current = false;
        setCurrentQuestion(next);
        setInputValue('');
        setFeedback(null);
        setIsManualPause(false);
        startFreshTimer();
      }
    },
    [clearAutoAdvance, clearTimeoutNotice, startFreshTimer, state.activeLevel, state.problemOps]
  );

  const submitAnswer = useCallback(
    (rawValue: string) => {
      if (!currentQuestion || feedback !== null || isManualPause) return;
      if (!rawValue.trim()) return;

      const numericAnswer = Number.parseInt(rawValue, 10);
      if (Number.isNaN(numericAnswer)) return;

      hasInteractedRef.current = true;

      const finalTimeMs =
        accumulatedMsRef.current + (segmentStartRef.current !== null ? performance.now() - segmentStartRef.current : 0);
      segmentStartRef.current = null;
      accumulatedMsRef.current = finalTimeMs;
      setElapsedMs(finalTimeMs);

      const activeLevel = state.activeLevel;
      const limits = getLevelTimeLimits(activeLevel);
      const isCorrect = numericAnswer === currentQuestion.answer;

      let tier: AnswerSpeedTier;
      if (!isCorrect) {
        tier = 'wrong';
      } else if (finalTimeMs <= limits.fastMs) {
        tier = 'fast';
      } else if (finalTimeMs <= limits.slowMs) {
        tier = 'medium';
      } else {
        tier = 'slow';
      }

      const currentProgressMap = state.progressByLevel[activeLevel];
      const existing = currentProgressMap[currentQuestion.id] ?? createEmptyCard(currentQuestion.id);

      const nextProgressMap: Record<string, CardProgress> = {};
      for (const [qId, card] of Object.entries(currentProgressMap)) {
        if (qId === currentQuestion.id) continue;
        nextProgressMap[qId] =
          card.status === 'review' && card.cooldown > 0
            ? { ...card, cooldown: Math.max(0, card.cooldown - 1) }
            : card;
      }

      let nextStatus = existing.status;
      let nextRepeats = existing.repeatsRemaining;
      let nextCooldown = 0;

      if (tier === 'wrong') {
        nextStatus = 'review';
        nextRepeats = 3;
        nextCooldown = 3;
      } else if (tier === 'slow') {
        nextStatus = 'review';
        nextRepeats = 3;
        nextCooldown = 3;
      } else if (tier === 'medium') {
        if (existing.status === 'new') {
          nextStatus = 'review';
          nextRepeats = 1;
          nextCooldown = 4;
        } else {
          nextRepeats = Math.max(0, existing.repeatsRemaining - 1);
          if (nextRepeats === 0) {
            nextStatus = 'mastered';
            nextCooldown = 0;
          } else {
            nextStatus = 'review';
            nextCooldown = 3;
          }
        }
      } else {
        if (existing.status === 'new') {
          nextStatus = 'mastered';
          nextRepeats = 0;
          nextCooldown = 0;
        } else {
          nextRepeats = Math.max(0, existing.repeatsRemaining - 1);
          if (nextRepeats === 0) {
            nextStatus = 'mastered';
            nextCooldown = 0;
          } else {
            nextStatus = 'review';
            nextCooldown = 3;
          }
        }
      }

      const updatedCard: CardProgress = {
        ...existing,
        status: nextStatus,
        repeatsRemaining: nextRepeats,
        cooldown: nextCooldown,
        attempts: existing.attempts + 1,
        correctCount: existing.correctCount + (isCorrect ? 1 : 0),
        wrongCount: existing.wrongCount + (isCorrect ? 0 : 1),
        lastTimeMs: Math.round(finalTimeMs),
        bestTimeMs:
          isCorrect && (existing.bestTimeMs === null || finalTimeMs < existing.bestTimeMs)
            ? Math.round(finalTimeMs)
            : existing.bestTimeMs,
        lastTier: tier,
      };

      nextProgressMap[currentQuestion.id] = updatedCard;

      const nowTs = Date.now();
      const { nextProblemOps, nextLevel2Progress } = applyProblemUpdate(
        state.problemOps,
        activeLevel === 2 ? nextProgressMap : state.progressByLevel[2],
        currentQuestion,
        tier,
        nowTs
      );

      const finalProgressByLevel: Record<LevelId, Record<string, CardProgress>> = {
        ...state.progressByLevel,
        [activeLevel]: nextProgressMap,
      };
      if (activeLevel !== 2) {
        finalProgressByLevel[2] = nextLevel2Progress;
      } else {
        // Keep current Level 2 session cards stable during active Level 2 session
        finalProgressByLevel[2] = nextProgressMap;
      }

      const logEntry: AnswerLogEntry = {
        id: `${nowTs}-${Math.random().toString(36).slice(2, 7)}`,
        question: currentQuestion,
        userAnswer: numericAnswer,
        isCorrect,
        timeMs: Math.round(finalTimeMs),
        tier,
        repeatsAfter: nextRepeats,
        timestamp: nowTs,
      };

      setState((prev) => ({
        ...prev,
        problemOps: nextProblemOps,
        progressByLevel: finalProgressByLevel,
        historyByLevel: {
          ...prev.historyByLevel,
          [activeLevel]: [logEntry, ...prev.historyByLevel[activeLevel]].slice(0, 30),
        },
      }));

      feedbackLockRef.current = true;
      setFeedback({
        question: currentQuestion,
        userAnswer: numericAnswer,
        isCorrect,
        timeMs: Math.round(finalTimeMs),
        tier,
        repeatsAfter: nextRepeats,
        justMastered: nextStatus === 'mastered',
        slowThresholdMs: limits.slowMs,
      });

      clearAutoAdvance();
      if (isCorrect) {
        const delayMs = tier === 'fast' ? 850 : 1450;
        autoAdvanceTimerRef.current = window.setTimeout(() => {
          advanceToNext(activeLevel, finalProgressByLevel[activeLevel], nextProblemOps, currentQuestion.id);
        }, delayMs);
      }
    },
    [
      advanceToNext,
      applyProblemUpdate,
      clearAutoAdvance,
      currentQuestion,
      feedback,
      isManualPause,
      state.activeLevel,
      state.problemOps,
      state.progressByLevel,
    ]
  );

  const pressDigit = useCallback(
    (digit: string) => {
      unlockAudio();
      clearTimeoutNotice();

      if (feedback !== null || feedbackLockRef.current) {
        if (feedback?.isCorrect) {
          advanceToNext(undefined, undefined, undefined, feedback.question.id);
        }
        return;
      }
      if (!currentQuestion || isManualPause) return;

      const expectedLen = String(currentQuestion.answer).length;
      const currentInput = inputValueRef.current;
      if (currentInput.length >= expectedLen) return;

      const nextValue = currentInput + digit;
      inputValueRef.current = nextValue;
      setInputValue(nextValue);

      if (nextValue.length >= expectedLen) {
        submitAnswer(nextValue);
      }
    },
    [advanceToNext, clearTimeoutNotice, currentQuestion, feedback, isManualPause, submitAnswer]
  );

  const pressBackspace = useCallback(() => {
    unlockAudio();
    if (feedback !== null || feedbackLockRef.current || isManualPause) return;
    const next = inputValueRef.current.slice(0, -1);
    inputValueRef.current = next;
    setInputValue(next);
  }, [feedback, isManualPause]);

  const dismissFeedback = useCallback(() => {
    unlockAudio();
    if (!feedback) return;
    advanceToNext(undefined, undefined, undefined, feedback.question.id);
  }, [advanceToNext, feedback]);

  useEffect(() => {
    return () => {
      clearAutoAdvance();
      if (timeoutNoticeTimerRef.current !== null) {
        window.clearTimeout(timeoutNoticeTimerRef.current);
      }
    };
  }, [clearAutoAdvance]);

  const activeProgressMap = state.progressByLevel[state.activeLevel];
  const activeQuestions = useMemo(() => {
    if (state.activeLevel !== 2) {
      return getQuestionsForLevel(state.activeLevel, state.problemOps);
    }
    // Keep Level 2 deck strictly aligned with the current progressByLevel[2] keys
    const deck: QuestionItem[] = [];
    for (const qId of Object.keys(state.progressByLevel[2])) {
      const q = parseQuestionFromId(qId, 2, state.problemOps);
      if (q) deck.push(q);
    }
    return deck.length > 0 ? deck : getQuestionsForLevel(2, state.problemOps);
  }, [state.activeLevel, state.problemOps, state.progressByLevel]);

  const activeHistory = state.historyByLevel[state.activeLevel];

  const stats = useMemo(() => {
    const cards = activeQuestions.map((q) => activeProgressMap[q.id] ?? createEmptyCard(q.id));
    const total = cards.length;
    const mastered = cards.filter((c) => c.status === 'mastered').length;
    const review = cards.filter((c) => c.status === 'review').length;
    const fresh = cards.filter((c) => c.status === 'new').length;
    const totalRepeatsPending = cards.reduce((acc, c) => (c.status === 'review' ? acc + c.repeatsRemaining : acc), 0);

    const timedCards = cards.filter((c) => c.bestTimeMs !== null);
    const avgBestMs =
      timedCards.length > 0
        ? Math.round(timedCards.reduce((acc, c) => acc + (c.bestTimeMs ?? 0), 0) / timedCards.length)
        : null;

    return {
      total,
      mastered,
      review,
      fresh,
      totalRepeatsPending,
      avgBestMs,
      isCompleted: total > 0 && mastered === total,
    };
  }, [activeProgressMap, activeQuestions]);

  const levelSummaries = useMemo(() => {
    return ([1, 2, 3, 4] as LevelId[]).reduce(
      (acc, lvl) => {
        const cards = Object.values(state.progressByLevel[lvl]);
        acc[lvl] = {
          total: cards.length,
          mastered: cards.filter((c) => c.status === 'mastered').length,
          review: cards.filter((c) => c.status === 'review').length,
        };
        return acc;
      },
      {} as Record<LevelId, { total: number; mastered: number; review: number }>
    );
  }, [state.progressByLevel]);

  const problemOpsCount = useMemo(
    () => Object.values(state.problemOps).filter((rec) => rec.score > 0).length,
    [state.problemOps]
  );

  return {
    activeProfile,
    savedProfilesMap,
    activeLevel: state.activeLevel,
    activeTimeLimits,
    problemOps: state.problemOps,
    problemOpsCount,
    currentQuestion,
    activeQuestions,
    activeProgressMap,
    activeHistory,
    inputValue,
    feedback,
    timeoutNotice,
    elapsedMs,
    isManualPause,
    stats,
    levelSummaries,
    selectProfile,
    resetProfile,
    selectLevel,
    resetLevel,
    pressDigit,
    pressBackspace,
    dismissFeedback,
    toggleManualPause: () => {
      unlockAudio();
      setIsManualPause((p) => !p);
    },
  };
}
