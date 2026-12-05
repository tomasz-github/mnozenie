import { AlertCircle, ArrowRight, CheckCircle2, Clock, Pause, Play, RotateCcw, Trophy, Volume2 } from 'lucide-react';
import { formatQuestion, LEVELS, LevelTimeLimits, MAX_ROUND_SIZE } from '../data/levels';
import { TimeoutNotice } from '../hooks/useTrainerEngine';
import { CardProgress, FeedbackState, LevelId, QuestionItem } from '../types/trainer';

interface PracticeStageProps {
  levelId: LevelId;
  timeLimits: LevelTimeLimits;
  question: QuestionItem | null;
  cardProgress: CardProgress | null;
  inputValue: string;
  feedback: FeedbackState | null;
  timeoutNotice: TimeoutNotice | null;
  elapsedMs: number;
  isPaused: boolean;
  stats: {
    total: number;
    mastered: number;
    review: number;
    fresh: number;
    roundTotal: number;
    roundMastered: number;
    roundReview: number;
    totalRepeatsPending: number;
    avgBestMs: number | null;
    isRoundCompleted: boolean;
    isCompleted: boolean;
  };
  onTogglePause: () => void;
  onDismissFeedback: () => void;
  onStartNextRound: () => void;
  onResetLevel: () => void;
  onSelectLevel: (levelId: LevelId) => void;
}

function formatSeconds(ms: number): string {
  return (ms / 1000).toFixed(1);
}

export function PracticeStage({
  levelId,
  timeLimits,
  question,
  cardProgress,
  inputValue,
  feedback,
  timeoutNotice,
  elapsedMs,
  isPaused,
  stats,
  onTogglePause,
  onDismissFeedback,
  onStartNextRound,
  onResetLevel,
  onSelectLevel,
}: PracticeStageProps) {
  const levelDef = LEVELS.find((l) => l.id === levelId)!;
  const displayTimeMs = feedback ? feedback.timeMs : elapsedMs;

  const fastSec = Math.round(timeLimits.fastMs / 1000);
  const slowSec = Math.round(timeLimits.slowMs / 1000);
  const timeoutSec = Math.round(timeLimits.timeoutMs / 1000);

  const timerZone =
    displayTimeMs <= timeLimits.fastMs ? 'fast' : displayTimeMs <= timeLimits.slowMs ? 'medium' : 'slow';

  const timerColorClass =
    timerZone === 'fast'
      ? 'text-emerald-700'
      : timerZone === 'medium'
        ? 'text-amber-700'
        : 'text-red-700';

  const timerLabel =
    timerZone === 'fast'
      ? `Szybkie tempo (≤ ${fastSec} s)`
      : timerZone === 'medium'
        ? `Do powtórki (${fastSec}–${slowSec} s)`
        : `Ponad ${slowSec} s (3× powtórka)`;

  const barPercent = Math.min(100, (displayTimeMs / timeLimits.timeoutMs) * 100);
  const fastMarkerPercent = (timeLimits.fastMs / timeLimits.timeoutMs) * 100;
  const slowMarkerPercent = (timeLimits.slowMs / timeLimits.timeoutMs) * 100;

  if (stats.isCompleted) {
    const nextLevel = levelId < 4 ? ((levelId + 1) as LevelId) : null;
    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 flex flex-col justify-between min-h-[260px] sm:min-h-[320px]">
        <div>
          <div className="flex items-center gap-2.5 text-emerald-700 font-semibold text-sm">
            <Trophy className="w-5 h-5" aria-hidden="true" />
            <span>Cały poziom ukończony</span>
          </div>
          <h2 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 text-balance">
            Wszystkie {stats.total} działań zaliczone
          </h2>
          <p className="mt-2 text-sm sm:text-base text-slate-600 max-w-lg">
            Opanowałeś cały {levelDef.shortTitle.toLowerCase()}: {levelDef.title}.
            {stats.avgBestMs !== null && (
              <> Średni najlepszy czas odpowiedzi to <span className="font-mono font-semibold tabular-nums text-slate-900">{formatSeconds(stats.avgBestMs)} s</span>.</>
            )}
          </p>
        </div>

        <div className="mt-8 flex flex-wrap items-center gap-3">
          {nextLevel && (
            <button
              type="button"
              onClick={() => onSelectLevel(nextLevel)}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-blue-700 text-white text-sm font-semibold hover:bg-blue-800 transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>Przejdź do Poziomu {nextLevel}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            onClick={onResetLevel}
            className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-slate-100 text-slate-800 text-sm font-semibold hover:bg-slate-200 transition-colors cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
            <span>Ćwicz ten poziom od nowa</span>
          </button>
        </div>
      </div>
    );
  }

  if (stats.isRoundCompleted) {
    const remainingCount = stats.total - stats.mastered;
    const nextBatchCount = Math.min(MAX_ROUND_SIZE, remainingCount);
    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 flex flex-col justify-between min-h-[260px] sm:min-h-[320px]">
        <div>
          <div className="flex items-center gap-2.5 text-emerald-700 font-semibold text-sm">
            <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
            <span>Runda ukończona</span>
          </div>
          <h2 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 text-balance">
            Zaliczone {stats.roundMastered}/{stats.roundTotal} w tej rundzie
          </h2>
          <p className="mt-2 text-sm sm:text-base text-slate-600 max-w-lg">
            Działania rozwiązane w czasie ≤ {fastSec} s nie wrócą już ponownie. W całym poziomie opanowałeś <strong className="font-semibold text-slate-900 tabular-nums">{stats.mastered}/{stats.total}</strong> działań (zostało {remainingCount}).
          </p>
        </div>

        <div className="mt-8 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onStartNextRound}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-blue-700 text-white text-sm font-semibold hover:bg-blue-800 transition-colors cursor-pointer whitespace-nowrap"
          >
            <span>Następna runda ({nextBatchCount} zadań)</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onResetLevel}
            className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-slate-100 text-slate-800 text-sm font-semibold hover:bg-slate-200 transition-colors cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
            <span>Wyzeruj poziom</span>
          </button>
        </div>
      </div>
    );
  }

  const equationText = question ? formatQuestion(question) : '';
  const isReviewQuestion = cardProgress?.status === 'review';
  const hasRounds = levelId === 1 || levelId === 3;

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-6 lg:p-8 flex flex-col justify-between">
      {/* Top metadata row */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs sm:text-sm text-slate-600">
          {hasRounds ? (
            <>
              <span className="font-semibold text-slate-900 tabular-nums">
                Runda: {stats.roundMastered}/{stats.roundTotal}
              </span>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <span className="tabular-nums">
                Poziom: {stats.mastered}/{stats.total}
              </span>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <span className="tabular-nums">
                Powtórki: <strong className="font-semibold text-slate-800">{stats.roundReview}</strong>
              </span>
            </>
          ) : (
            <>
              <span className="font-semibold text-slate-900 tabular-nums">
                {stats.mastered}/{stats.total} zaliczonych
              </span>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <span className="tabular-nums">
                W powtórkach: <strong className="font-semibold text-slate-800">{stats.review}</strong>
              </span>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={onTogglePause}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-lg text-xs sm:text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          aria-label={isPaused ? 'Wznów stoper' : 'Wstrzymaj stoper'}
        >
          {isPaused ? (
            <>
              <Play className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Wznów</span>
            </>
          ) : (
            <>
              <Pause className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Pauza</span>
            </>
          )}
        </button>
      </div>

      {/* Live timer bar */}
      <div className="mt-3 sm:mt-4">
        <div className="flex items-baseline justify-between text-xs sm:text-sm mb-1.5">
          <span className={`inline-flex items-center gap-1.5 font-medium ${timerColorClass}`}>
            <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{timerLabel}</span>
          </span>
          <span className={`font-mono font-semibold tabular-nums text-sm sm:text-base ${timerColorClass}`}>
            {formatSeconds(displayTimeMs)} / {timeoutSec}.0 s
          </span>
        </div>

        <div className="relative h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
          <div
            className={`h-full transition-[width] duration-75 ${
              timerZone === 'fast'
                ? 'bg-emerald-600'
                : timerZone === 'medium'
                  ? 'bg-amber-500'
                  : 'bg-red-600'
            }`}
            style={{ width: `${barPercent}%` }}
          />
          <div
            className="absolute top-0 bottom-0 w-0.5 bg-slate-400/70"
            style={{ left: `${fastMarkerPercent}%` }}
            title={`Próg szybkiej odpowiedzi (${fastSec} s)`}
          />
          <div
            className="absolute top-0 bottom-0 w-0.5 bg-red-400/80"
            style={{ left: `${slowMarkerPercent}%` }}
            title={`Próg ${slowSec} s (3 powtórki)`}
          />
        </div>
      </div>

      {/* Center Equation Stage */}
      <div className="my-3 sm:my-8 lg:my-10 flex flex-col items-center justify-center min-h-[100px] sm:min-h-[150px]">
        {isPaused ? (
          <div className="text-center py-4">
            <p className="text-lg font-semibold text-slate-900">Trening wstrzymany</p>
            <p className="mt-1 text-sm text-slate-500">Stoper nie odlicza czasu podczas przerwy.</p>
            <button
              type="button"
              onClick={onTogglePause}
              className="mt-4 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-700 text-white text-sm font-semibold hover:bg-blue-800 transition-colors cursor-pointer"
            >
              <Play className="w-4 h-4" aria-hidden="true" />
              <span>Wróć do liczenia</span>
            </button>
          </div>
        ) : (
          <>
            <div className="h-5 mb-2 flex items-center justify-center text-xs sm:text-sm">
              {isReviewQuestion && cardProgress && (
                <span className="inline-flex items-center gap-1.5 text-amber-700 font-medium">
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>
                    Powtórka · do zaliczenia jeszcze {cardProgress.repeatsRemaining}×
                  </span>
                </span>
              )}
            </div>

            <div className="flex items-center justify-center gap-3 sm:gap-5 flex-wrap">
              <span className="font-mono font-bold text-4xl sm:text-5xl lg:text-6xl tracking-tight text-slate-900 tabular-nums">
                {equationText} =
              </span>

              <div
                aria-live="polite"
                aria-label="Wpisana odpowiedź"
                className={`min-w-[88px] sm:min-w-[116px] h-[60px] sm:h-[76px] px-4 rounded-xl border-2 flex items-center justify-center font-mono font-bold text-4xl sm:text-5xl lg:text-6xl tabular-nums transition-colors ${
                  feedback
                    ? feedback.isCorrect
                      ? 'bg-emerald-50 border-emerald-500 text-emerald-800'
                      : 'bg-red-50 border-red-500 text-red-700'
                    : inputValue
                      ? 'bg-blue-50/60 border-blue-600 text-slate-900'
                      : 'bg-slate-50 border-slate-300 text-slate-400'
                }`}
              >
                {feedback ? feedback.userAnswer : inputValue || '?'}
              </div>
            </div>
          </>
        )}
      </div>

      {/* Feedback / Timeout slot */}
      <div className="min-h-[56px] flex items-center justify-center">
        {feedback ? (
          <div
            onClick={feedback.isCorrect ? onDismissFeedback : undefined}
            className={`w-full rounded-xl px-4 py-3 flex items-center justify-between gap-3 border text-sm ${
              feedback.isCorrect
                ? feedback.tier === 'fast'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900 cursor-pointer'
                  : feedback.tier === 'medium'
                    ? 'bg-amber-50 border-amber-200 text-amber-900 cursor-pointer'
                    : 'bg-red-50 border-red-200 text-red-900 cursor-pointer'
                : 'bg-red-50 border-red-200 text-red-900'
            }`}
          >
            <div className="flex items-center gap-2.5">
              {feedback.isCorrect ? (
                <CheckCircle2 className="w-5 h-5 shrink-0" aria-hidden="true" />
              ) : (
                <AlertCircle className="w-5 h-5 shrink-0" aria-hidden="true" />
              )}
              <div>
                {feedback.isCorrect ? (
                  feedback.justMastered ? (
                    <span className="font-semibold">
                      Świetnie! {formatSeconds(feedback.timeMs)} s — zaliczone.
                    </span>
                  ) : feedback.tier === 'slow' ? (
                    <span className="font-semibold">
                      Dobrze, ale czas {formatSeconds(feedback.timeMs)} s (&gt;{Math.round(feedback.slowThresholdMs / 1000)} s) — powtórzymy 3 razy.
                    </span>
                  ) : (
                    <span className="font-semibold">
                      Dobrze ({formatSeconds(feedback.timeMs)} s) — wróci jeszcze {feedback.repeatsAfter}×.
                    </span>
                  )
                ) : (
                  <span className="font-semibold">
                    Poprawny wynik to <span className="font-mono text-base underline decoration-2">{feedback.question.answer}</span> — powtórzymy 3 razy.
                  </span>
                )}
              </div>
            </div>

            {!feedback.isCorrect && (
              <button
                type="button"
                onClick={onDismissFeedback}
                className="px-3 py-1.5 rounded-lg bg-red-700 text-white text-xs font-semibold hover:bg-red-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Rozumiem
              </button>
            )}
          </div>
        ) : timeoutNotice ? (
          <div className="w-full rounded-xl px-4 py-3 flex items-center gap-2.5 border bg-red-50 border-red-200 text-red-900 text-sm">
            <Volume2 className="w-5 h-5 shrink-0" aria-hidden="true" />
            <span className="font-semibold">
              Minęło {timeoutNotice.timeoutSeconds} s na {formatQuestion(timeoutNotice.question)} — niezaliczone (wróci 3×).
            </span>
          </div>
        ) : (
          <p className="text-xs sm:text-sm text-slate-500 text-center">
            Wpisz wynik — sprawdzenie następuje automatycznie.
          </p>
        )}
      </div>
    </div>
  );
}
