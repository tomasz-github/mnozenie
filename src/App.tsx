import { useState } from 'react';
import { ChevronDown, RotateCcw, Trash2 } from 'lucide-react';
import { NumericKeypad } from './components/NumericKeypad';
import { PracticeStage } from './components/PracticeStage';
import { ProgressGrid } from './components/ProgressGrid';
import { RulesPanel } from './components/RulesPanel';
import { LEVELS } from './data/levels';
import { useTrainerEngine } from './hooks/useTrainerEngine';
import { ALPHABET_PROFILES, LevelId, ProfileId } from './types/trainer';

type ActiveTab = 'practice' | 'progress' | 'rules';

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('practice');
  const [confirmResetProfile, setConfirmResetProfile] = useState<boolean>(false);

  const engine = useTrainerEngine(activeTab !== 'practice');
  const activeCardProgress = engine.currentQuestion
    ? engine.activeProgressMap[engine.currentQuestion.id] ?? null
    : null;

  const activeLevelDef = LEVELS.find((l) => l.id === engine.activeLevel)!;
  const activeSummary = engine.levelSummaries[engine.activeLevel];

  return (
    <div className="min-h-dvh flex flex-col bg-[#F8FAFC] text-slate-900">
      {/* Top Bar Contract: 3 zones (wordmark, nav links, 1 primary action) */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-4 sm:gap-8">
          {/* Zone 1: Brand wordmark */}
          <a
            href="#trening"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('practice');
            }}
            className="text-lg sm:text-xl font-extrabold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            Tabliczka
          </a>

          {/* Zone 2: Clean single-line nav links */}
          <nav
            aria-label="Nawigacja główna"
            className="flex items-center gap-4 sm:gap-7 text-xs sm:text-sm font-semibold"
          >
            <button
              type="button"
              onClick={() => setActiveTab('practice')}
              className={`py-1.5 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'practice'
                  ? 'border-blue-700 text-slate-900'
                  : 'border-transparent text-slate-500 hover:text-slate-900'
              }`}
            >
              Trening
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('progress')}
              className={`py-1.5 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'progress'
                  ? 'border-blue-700 text-slate-900'
                  : 'border-transparent text-slate-500 hover:text-slate-900'
              }`}
            >
              Siatka postępu
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('rules')}
              className={`py-1.5 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'rules'
                  ? 'border-blue-700 text-slate-900'
                  : 'border-transparent text-slate-500 hover:text-slate-900'
              }`}
            >
              Zasady
            </button>
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => engine.resetLevel(engine.activeLevel)}
              aria-label="Resetuj bieżący poziom"
              className="inline-flex items-center gap-1.5 px-3 sm:px-4 py-2 rounded-lg bg-slate-900 text-white text-xs sm:text-sm font-semibold hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">Resetuj poziom</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-3 sm:px-6 py-3 sm:py-6 flex flex-col">
        {/* Workspace Toolbar: Profile A-Z dropdown + Reset + Level dropdown */}
        <section aria-label="Wybór profilu i poziomu" className="mb-3 sm:mb-6">
          <div className="bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 sm:px-4 sm:py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 sm:gap-4">
            {/* Profile A-Z selector & Reset */}
            <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
              <div className="flex items-center gap-2">
                <label
                  htmlFor="profile-select"
                  className="text-xs sm:text-sm font-semibold text-slate-600 whitespace-nowrap shrink-0"
                >
                  Profil:
                </label>
                <div className="relative">
                  <select
                    id="profile-select"
                    value={engine.activeProfile}
                    onChange={(e) => {
                      setConfirmResetProfile(false);
                      engine.selectProfile(e.target.value as ProfileId);
                      e.currentTarget.blur();
                    }}
                    className="appearance-none bg-slate-50 border border-slate-200 hover:border-slate-300 rounded-lg pl-3 pr-8 py-2 text-sm font-bold text-slate-900 focus:outline-2 focus:outline-offset-1 focus:outline-blue-600 cursor-pointer"
                  >
                    {ALPHABET_PROFILES.map((letter) => (
                      <option key={letter} value={letter}>
                        {letter}
                        {engine.savedProfilesMap[letter] ? ' (zapisany)' : ''}
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    className="w-4 h-4 text-slate-500 pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2"
                    aria-hidden="true"
                  />
                </div>
              </div>

              {confirmResetProfile ? (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      engine.resetProfile(engine.activeProfile);
                      setConfirmResetProfile(false);
                    }}
                    className="px-2.5 py-2 rounded-lg bg-red-600 text-white text-xs font-semibold hover:bg-red-700 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Potwierdź reset {engine.activeProfile}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmResetProfile(false)}
                    className="px-2.5 py-2 rounded-lg bg-slate-100 text-slate-700 text-xs font-semibold hover:bg-slate-200 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Anuluj
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmResetProfile(true)}
                  aria-label={`Resetuj profil ${engine.activeProfile}`}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-100 text-slate-700 text-xs sm:text-sm font-semibold hover:bg-slate-200 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Trash2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Resetuj profil</span>
                </button>
              )}
            </div>

            {/* Level dropdown */}
            <div className="flex items-center gap-2 sm:gap-3 flex-1 lg:justify-end min-w-0">
              <label
                htmlFor="level-select"
                className="text-xs sm:text-sm font-semibold text-slate-600 whitespace-nowrap shrink-0"
              >
                Poziom:
              </label>
              <div className="relative flex-1 lg:max-w-sm">
                <select
                  id="level-select"
                  value={engine.activeLevel}
                  onChange={(e) => {
                    engine.selectLevel(Number(e.target.value) as LevelId);
                    e.currentTarget.blur();
                  }}
                  className="w-full appearance-none bg-slate-50 border border-slate-200 hover:border-slate-300 rounded-lg pl-3 pr-9 py-2 text-sm font-semibold text-slate-900 focus:outline-2 focus:outline-offset-1 focus:outline-blue-600 cursor-pointer"
                >
                  {LEVELS.map((lvl) => {
                    const summary = engine.levelSummaries[lvl.id];
                    return (
                      <option key={lvl.id} value={lvl.id}>
                        {lvl.shortTitle}: {lvl.title} ({summary.mastered}/{summary.total})
                      </option>
                    );
                  })}
                </select>
                <ChevronDown
                  className="w-4 h-4 text-slate-500 pointer-events-none absolute right-3 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
              </div>

              <span className="hidden xl:inline text-xs text-slate-500 tabular-nums whitespace-nowrap shrink-0">
                {activeLevelDef.id === 2 && engine.problemOpsCount > 0
                  ? `${Math.min(engine.problemOpsCount, 12)} z trudności · `
                  : ''}
                {activeSummary.mastered}/{activeSummary.total}
              </span>
            </div>
          </div>
        </section>

        {/* Active View */}
        {activeTab === 'practice' && (
          <div className="flex-1 flex flex-col lg:grid lg:grid-cols-12 lg:gap-8 lg:items-start justify-between gap-3">
            {/* Left / Top Zone: Interactive Equation Stage */}
            <div className="lg:col-span-7 flex flex-col gap-4">
              <PracticeStage
                levelId={engine.activeLevel}
                timeLimits={engine.activeTimeLimits}
                question={engine.currentQuestion}
                cardProgress={activeCardProgress}
                inputValue={engine.inputValue}
                feedback={engine.feedback}
                timeoutNotice={engine.timeoutNotice}
                elapsedMs={engine.elapsedMs}
                isPaused={engine.isManualPause}
                stats={engine.stats}
                onTogglePause={engine.toggleManualPause}
                onDismissFeedback={engine.dismissFeedback}
                onStartNextRound={engine.startNextRound}
                onResetLevel={() => engine.resetLevel(engine.activeLevel)}
                onSelectLevel={engine.selectLevel}
              />

              {/* Desktop recent answers strip below stage */}
              {engine.activeHistory.length > 0 && (
                <div className="hidden lg:block bg-white border border-slate-200 rounded-2xl px-6 py-4">
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-500 mb-2.5">
                    <span>Ostatnie odpowiedzi (Profil {engine.activeProfile})</span>
                    <button
                      type="button"
                      onClick={() => setActiveTab('progress')}
                      className="text-blue-700 hover:underline cursor-pointer"
                    >
                      Zobacz pełną siatkę
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-x-5 gap-y-2 text-xs tabular-nums">
                    {engine.activeHistory.slice(0, 6).map((item) => {
                      const symbol = item.question.operator === 'mul' ? '×' : '/';
                      return (
                        <div key={item.id} className="flex items-center gap-1.5">
                          <span className="font-mono font-semibold text-slate-800">
                            {item.question.left}{symbol}{item.question.right}={item.userAnswer ?? '?'}
                          </span>
                          <span
                            className={
                              item.tier === 'fast'
                                ? 'text-emerald-700'
                                : item.tier === 'medium'
                                  ? 'text-amber-700'
                                  : 'text-red-700'
                            }
                          >
                            ({item.tier === 'timeout' ? `${Math.round(item.timeMs / 1000)} s limit` : `${(item.timeMs / 1000).toFixed(1)} s`})
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Right / Bottom Thumb Zone: On-Screen Numeric Keypad */}
            <div className="lg:col-span-5 mt-auto lg:mt-0 w-full">
              <NumericKeypad
                hasInput={engine.inputValue.length > 0}
                isFeedbackShown={engine.feedback !== null}
                isWrongFeedback={engine.feedback !== null && !engine.feedback.isCorrect}
                isPaused={engine.isManualPause}
                isCompleted={engine.stats.isCompleted || engine.stats.isRoundCompleted}
                onDigit={engine.pressDigit}
                onBackspace={engine.pressBackspace}
                onDismissFeedback={engine.dismissFeedback}
              />
            </div>
          </div>
        )}

        {activeTab === 'progress' && (
          <ProgressGrid
            levelId={engine.activeLevel}
            activeProfile={engine.activeProfile}
            problemOpsCount={engine.problemOpsCount}
            questions={engine.activeQuestions}
            progressMap={engine.activeProgressMap}
            history={engine.activeHistory}
            onResetLevel={() => engine.resetLevel(engine.activeLevel)}
          />
        )}

        {activeTab === 'rules' && <RulesPanel />}
      </main>
    </div>
  );
}
