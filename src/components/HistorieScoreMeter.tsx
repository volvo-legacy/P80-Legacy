import React from 'react';
import { ShieldCheck, Info } from 'lucide-react';

interface HistorieScoreMeterProps {
  score: number;
  showBreakdown?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

export function HistorieScoreMeter({ score, showBreakdown = false, size = 'md' }: HistorieScoreMeterProps) {
  const getScoreColor = (val: number) => {
    if (val >= 80) return 'text-emerald-500 bg-emerald-50 border-emerald-200 dark:bg-emerald-950/40 dark:border-emerald-800 dark:text-emerald-400';
    if (val >= 60) return 'text-sky-500 bg-sky-50 border-sky-200 dark:bg-sky-950/40 dark:border-sky-800 dark:text-sky-400';
    if (val >= 40) return 'text-amber-500 bg-amber-50 border-amber-200 dark:bg-amber-950/40 dark:border-amber-800 dark:text-amber-400';
    return 'text-rose-500 bg-rose-50 border-rose-200 dark:bg-rose-950/40 dark:border-rose-800 dark:text-rose-400';
  };

  const getScoreLabel = (val: number) => {
    if (val >= 85) return 'Uitzonderlijk compleet';
    if (val >= 70) return 'Rijk gedocumenteerd';
    if (val >= 50) return 'Goede basis';
    return 'Basis archief (RDW)';
  };

  if (size === 'sm') {
    return (
      <div className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-semibold border ${getScoreColor(score)}`}>
        <ShieldCheck className="w-3.5 h-3.5" />
        <span>Historie {score}%</span>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <div className={`p-1.5 rounded-lg border ${getScoreColor(score)}`}>
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs uppercase tracking-wider text-neutral-500 font-semibold">
              Historie-score
            </div>
            <div className="text-xl font-bold tracking-tight text-neutral-900 dark:text-neutral-100 flex items-baseline gap-1.5">
              <span>{score}%</span>
              <span className="text-xs font-medium text-neutral-500">
                • {getScoreLabel(score)}
              </span>
            </div>
          </div>
        </div>

        <div className="text-right">
          <span className="text-xs text-neutral-500 flex items-center justify-end gap-1">
            <Info className="w-3.5 h-3.5" />
            Niet als spel, maar ter verificatie
          </span>
        </div>
      </div>

      {/* Progress bar */}
      <div className="w-full bg-neutral-200 dark:bg-neutral-800 h-2.5 rounded-full overflow-hidden">
        <div
          className={`h-full transition-all duration-500 rounded-full ${
            score >= 80 ? 'bg-emerald-500' : score >= 60 ? 'bg-sky-500' : score >= 40 ? 'bg-amber-500' : 'bg-rose-500'
          }`}
          style={{ width: `${score}%` }}
        />
      </div>

      {showBreakdown && (
        <p className="text-xs text-neutral-500 mt-1 leading-relaxed">
          Berekend aan de hand van geverifieerde RDW-gegevens, geregistreerde eigenaren, onderhoudsfacturen, tijdlijngebeurtenissen, modificaties en beeldmateriaal.
        </p>
      )}
    </div>
  );
}
