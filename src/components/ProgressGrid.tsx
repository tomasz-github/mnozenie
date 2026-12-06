import { Check, Clock, RotateCcw } from 'lucide-react';
import { formatQuestion, LEVELS } from '../data/levels';
import { AnswerLogEntry, CardProgress, LevelId, QuestionItem } from '../types/trainer';

interface ProgressGridProps {
  levelId: LevelId;
  activeProfile: string;
  problemOpsCount: number;
  questions: QuestionItem[];
  progressMap: Record<string, CardProgress>;
  history: AnswerLogEntry[];
  onResetLevel: () => void;
}

function formatMs(ms: number | null): string {
  if (ms === null) return '—';
  return `${(ms / 1000).toFixed(1)} s`;
}

export function ProgressGrid({
  levelId,
  activeProfile,
  problemOpsCount,
  questions,
  progressMap,
  history,
  onResetLevel,
}: ProgressGridProps) {
  const levelDef = LEVELS.find((l) => l.id === levelId)!;

  const masteredCount = questions.filter((q) => progressMap[q.id]?.status === 'mastered').length;
  const reviewCount = questions.filter((q) => progressMap[q.id]?.status === 'review').length;
  const newCount = questions.length - masteredCount - reviewCount;

  return (
    <div className="space-y-8">
      {/* Summary Header */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            {levelDef.shortTitle}: {levelDef.title}
          </h2>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-600 tabular-nums">
            <span>Profil {activeProfile}</span>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <span className="inline-flex items-center gap-1.5 text-emerald-700 font-medium">
              <Check className="w-4 h-4" aria-hidden="true" />
              Zaliczone: {masteredCount}
            </span>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <span className="inline-flex items-center gap-1.5 text-amber-700 font-medium">
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              Do powtórki: {reviewCount}
            </span>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <span className="text-slate-500">Pozostało nowych: {newCount}</span>
            {levelId === '2' && problemOpsCount > 0 && (
              <>
                <span aria-hidden="true" className="text-slate-300">·</span>
                <span className="text-blue-700 font-medium">
                  Z Twoich trudności: {Math.min(problemOpsCount, questions.length)}
                </span>
              </>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={onResetLevel}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-slate-100 text-slate-800 text-sm font-semibold hover:bg-slate-200 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <RotateCcw className="w-4 h-4" aria-hidden="true" />
          <span>Wyzeruj poziom</span>
        </button>
      </div>

      {/* Cards grid (never shows answers) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
        {questions.map((q) => {
          const card = progressMap[q.id];
          const isMastered = card?.status === 'mastered';
          const isReview = card?.status === 'review';
          const isHeavyReview = isReview && card.repeatsRemaining >= 2;

          const surfaceClass = isMastered
            ? 'bg-emerald-50/70 border-emerald-300'
            : isHeavyReview
              ? 'bg-red-50/70 border-red-300'
              : isReview
                ? 'bg-amber-50/70 border-amber-300'
                : 'bg-white border-slate-200';

          return (
            <div
              key={q.id}
              className={`rounded-xl border p-4 flex flex-col justify-between ${surfaceClass}`}
            >
              <div className="flex items-baseline justify-between gap-2">
                <span className="font-mono font-bold text-lg text-slate-900 tabular-nums">
                  {formatQuestion(q)}
                </span>
                {q.fromProblemHistory && (
                  <span className="text-[11px] font-medium text-blue-700 whitespace-nowrap">
                    Z trudności
                  </span>
                )}
              </div>

              <div className="mt-3 flex items-center justify-between text-xs tabular-nums">
                {isMastered ? (
                  <span className="inline-flex items-center gap-1 font-semibold text-emerald-800">
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                    Zaliczone
                  </span>
                ) : isReview ? (
                  <span
                    className={`inline-flex items-center gap-1 font-semibold ${
                      isHeavyReview ? 'text-red-800' : 'text-amber-800'
                    }`}
                  >
                    <RotateCcw className="w-3 h-3" aria-hidden="true" />
                    Powtórka {card.repeatsRemaining}×
                  </span>
                ) : (
                  <span className="text-slate-500">Nowe</span>
                )}

                <span className="font-mono text-slate-600">
                  {formatMs(card?.bestTimeMs ?? null)}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Recent answers log */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6">
        <h3 className="text-base font-bold text-slate-900">Ostatnie odpowiedzi</h3>
        {history.length === 0 ? (
          <p className="mt-2 text-sm text-slate-500">
            Brak rozwiązanych zadań w tym poziomie. Zacznij trening, aby zobaczyć czasy i powtórki.
          </p>
        ) : (
          <div className="mt-3 divide-y divide-slate-100">
            {history.slice(0, 12).map((entry) => (
              <div
                key={entry.id}
                className="py-2.5 flex items-center justify-between gap-4 text-sm"
              >
                <div className="flex items-center gap-3">
                  <span className="font-mono font-semibold text-slate-900 tabular-nums min-w-[76px]">
                    {formatQuestion(entry.question)} = {entry.userAnswer ?? '—'}
                  </span>
                </div>

                <div className="flex items-center gap-3 text-xs tabular-nums">
                  <span
                    className={`font-medium ${
                      entry.tier === 'fast'
                        ? 'text-emerald-700'
                        : entry.tier === 'medium'
                          ? 'text-amber-700'
                          : 'text-red-700'
                    }`}
                  >
                    {entry.tier === 'fast'
                      ? 'Szybko'
                      : entry.tier === 'medium'
                        ? 'Powtórka'
                        : entry.tier === 'slow'
                          ? `Ponad ${levelId === '4' ? 20 : 15} s (3×)`
                          : entry.tier === 'timeout'
                            ? `Brak odpowiedzi ${Math.round(entry.timeMs / 1000)} s (3×)`
                            : 'Błąd (3×)'}
                  </span>
                  <span aria-hidden="true" className="text-slate-300">·</span>
                  <span className="inline-flex items-center gap-1 font-mono text-slate-700">
                    <Clock className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                    {formatMs(entry.timeMs)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
