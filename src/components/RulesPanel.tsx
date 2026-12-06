import { CheckCircle2, Clock, RotateCcw, User, Volume2 } from 'lucide-react';
import { LEVELS } from '../data/levels';

export function RulesPanel() {
  return (
    <div className="space-y-8">
      <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8">
        <h2 className="text-xl sm:text-2xl font-bold text-slate-900">
          Jak działają czasy, powtórki i profile
        </h2>
        <p className="mt-2 text-sm sm:text-base text-slate-600 max-w-2xl">
          Po wejściu na stronę trening startuje w trybie pauzy — czas jest liczony dopiero od kliknięcia przycisku <strong>Wznów</strong>. Wynik sprawdzany jest automatycznie po wpisaniu odpowiedniej liczby cyfr.
        </p>

        {/* Poziomy 1A–1C, 2, 3A–3C */}
        <div className="mt-6">
          <h3 className="text-sm font-bold text-slate-900 mb-3">
            Poziomy 1A–1C, 2 oraz 3A–3C
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4">
              <div className="flex items-center gap-2 text-emerald-800 font-semibold text-sm">
                <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Szybko (≤ 7 s)</span>
              </div>
              <p className="mt-2 text-sm text-slate-700">
                Działanie jest od razu zaliczane i nie wraca już w tym poziomie.
              </p>
            </div>

            <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-4">
              <div className="flex items-center gap-2 text-amber-800 font-semibold text-sm">
                <Clock className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Dłużej (7–15 s)</span>
              </div>
              <p className="mt-2 text-sm text-slate-700">
                Działanie wraca do powtórki po kilku innych pytaniach.
              </p>
            </div>

            <div className="rounded-xl border border-red-200 bg-red-50/50 p-4">
              <div className="flex items-center gap-2 text-red-800 font-semibold text-sm">
                <RotateCcw className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Ponad 15 s lub błąd</span>
              </div>
              <p className="mt-2 text-sm text-slate-700">
                Działanie musi zostać powtórzone 3 razy w odstępach co kilka pytań.
              </p>
            </div>

            <div className="rounded-xl border border-red-200 bg-red-50/50 p-4">
              <div className="flex items-center gap-2 text-red-800 font-semibold text-sm">
                <Volume2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Brak wyniku przez 20 s</span>
              </div>
              <p className="mt-2 text-sm text-slate-700">
                Sygnał dźwiękowy, działanie niezaliczone (wraca 3×) i pojawia się nowe.
              </p>
            </div>
          </div>
        </div>

        {/* Poziom 4 */}
        <div className="mt-7 pt-6 border-t border-slate-100">
          <h3 className="text-sm font-bold text-slate-900 mb-3">
            Poziom 4 (mnożenie ×12 oraz 11×11, 11×12)
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4">
              <div className="flex items-center gap-2 text-emerald-800 font-semibold text-sm">
                <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Szybko (≤ 10 s)</span>
              </div>
              <p className="mt-2 text-sm text-slate-700">
                Działanie jest od razu zaliczane jako opanowane.
              </p>
            </div>

            <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-4">
              <div className="flex items-center gap-2 text-amber-800 font-semibold text-sm">
                <Clock className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Dłużej (10–20 s)</span>
              </div>
              <p className="mt-2 text-sm text-slate-700">
                Działanie wraca do powtórki po kilku innych pytaniach.
              </p>
            </div>

            <div className="rounded-xl border border-red-200 bg-red-50/50 p-4">
              <div className="flex items-center gap-2 text-red-800 font-semibold text-sm">
                <RotateCcw className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Ponad 20 s lub błąd</span>
              </div>
              <p className="mt-2 text-sm text-slate-700">
                Działanie musi zostać powtórzone 3 razy zanim zostanie zaliczone.
              </p>
            </div>

            <div className="rounded-xl border border-red-200 bg-red-50/50 p-4">
              <div className="flex items-center gap-2 text-red-800 font-semibold text-sm">
                <Volume2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Brak wyniku przez 30 s</span>
              </div>
              <p className="mt-2 text-sm text-slate-700">
                Sygnał dźwiękowy, działanie niezaliczone (wraca 3×) i pojawia się nowe.
              </p>
            </div>
          </div>
        </div>

        {/* Profile A-Z i Poziom 2 */}
        <div className="mt-7 pt-6 border-t border-slate-100">
          <div className="flex items-center gap-2 text-slate-900 font-bold text-sm mb-2">
            <User className="w-4 h-4 text-blue-700" aria-hidden="true" />
            <span>Profile A–Z i zapamiętywanie w ciasteczkach</span>
          </div>
          <p className="text-sm text-slate-600 max-w-3xl">
            Każdy profil (od A do Z) zapisuje osobno w ciasteczkach przeglądarki ostatnie wyniki, postępy na wszystkich poziomach oraz listę mnożeń, które sprawiły trudność (błędy, przekroczony czas lub wolniejsze odpowiedzi). Trudne mnożenia automatycznie trafiają do <strong>Poziomu 2</strong> wybranego profilu. Cała tabliczka mnożenia i dzielenia podzielona jest na krótsze poziomy po 24 i 16 działań (<strong>1A, 1B, 1C</strong> oraz <strong>3A, 3B, 3C</strong>). Przycisk <strong>Resetuj profil</strong> zeruje wszystkie dane wybranego profilu, a <strong>Resetuj poziom</strong> czyści tylko bieżący poziom.
          </p>
        </div>
      </div>

      {/* Levels overview */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8">
        <h3 className="text-lg font-bold text-slate-900">Opis wszystkich poziomów</h3>
        <div className="mt-4 divide-y divide-slate-100">
          {LEVELS.map((lvl) => (
            <div key={lvl.id} className="py-3.5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-baseline gap-1 sm:gap-4">
              <span className="font-semibold text-slate-900 text-sm min-w-[180px] shrink-0">
                {lvl.shortTitle} · {lvl.title}
              </span>
              <span className="text-sm text-slate-600">{lvl.description}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
