import { useEffect } from 'react';
import { Delete } from 'lucide-react';

interface NumericKeypadProps {
  hasInput: boolean;
  isFeedbackShown: boolean;
  isWrongFeedback: boolean;
  isPaused: boolean;
  isCompleted: boolean;
  onDigit: (digit: string) => void;
  onBackspace: () => void;
  onDismissFeedback: () => void;
}

const DIGIT_ROWS = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
];

export function NumericKeypad({
  hasInput,
  isFeedbackShown,
  isWrongFeedback,
  isPaused,
  isCompleted,
  onDigit,
  onBackspace,
  onDismissFeedback,
}: NumericKeypadProps) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (isCompleted || isPaused) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.key >= '0' && e.key <= '9') {
        e.preventDefault();
        if (isWrongFeedback) return;
        onDigit(e.key);
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        onBackspace();
      } else if ((e.key === 'Enter' || e.key === ' ') && isFeedbackShown) {
        e.preventDefault();
        onDismissFeedback();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    isCompleted,
    isFeedbackShown,
    isPaused,
    isWrongFeedback,
    onBackspace,
    onDigit,
    onDismissFeedback,
  ]);

  const disabledDigits = isCompleted || isPaused || isWrongFeedback;

  return (
    <div
      className="w-full select-none"
      role="group"
      aria-label="Klawiatura numeryczna"
    >
      <div className="grid grid-cols-3 gap-2 sm:gap-2.5">
        {DIGIT_ROWS.flat().map((digit) => (
          <button
            key={digit}
            type="button"
            disabled={disabledDigits}
            onClick={() => onDigit(digit)}
            className="touch-key flex items-center justify-center min-h-[54px] sm:min-h-[64px] lg:min-h-[72px] rounded-xl bg-white border border-slate-200 text-2xl sm:text-[26px] font-mono font-semibold text-slate-900 tabular-nums shadow-[0_1px_2px_rgba(15,23,42,0.04)] hover:bg-slate-50 hover:border-slate-300 active:scale-[0.97] active:bg-slate-100 transition-all duration-100 disabled:opacity-45 disabled:pointer-events-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 cursor-pointer"
          >
            {digit}
          </button>
        ))}

        {/* Bottom row without Sprawdź button: 0 (2 cols) and Backspace (1 col) */}
        <button
          type="button"
          disabled={disabledDigits}
          onClick={() => onDigit('0')}
          className="touch-key col-span-2 flex items-center justify-center min-h-[54px] sm:min-h-[64px] lg:min-h-[72px] rounded-xl bg-white border border-slate-200 text-2xl sm:text-[26px] font-mono font-semibold text-slate-900 tabular-nums shadow-[0_1px_2px_rgba(15,23,42,0.04)] hover:bg-slate-50 hover:border-slate-300 active:scale-[0.97] active:bg-slate-100 transition-all duration-100 disabled:opacity-45 disabled:pointer-events-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 cursor-pointer"
        >
          0
        </button>

        <button
          type="button"
          disabled={isCompleted || isPaused || isFeedbackShown || !hasInput}
          onClick={onBackspace}
          aria-label="Usuń ostatnią cyfrę"
          className="touch-key flex items-center justify-center min-h-[54px] sm:min-h-[64px] lg:min-h-[72px] rounded-xl bg-slate-100 border border-slate-200 text-slate-700 hover:bg-slate-200/80 active:scale-[0.97] transition-all duration-100 disabled:opacity-40 disabled:pointer-events-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 cursor-pointer"
        >
          <Delete className="w-6 h-6" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
