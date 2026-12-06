import React from 'react';

interface HistorieScoreMeterProps {
  score: number;
  showBreakdown?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

export function HistorieScoreMeter({ score, showBreakdown = false, size = 'md' }: HistorieScoreMeterProps) {
  const getScoreLabel = (val: number) => {
    if (val >= 85) return 'Uitzonderlijk compleet';
    if (val >= 70) return 'Rijk gedocumenteerd';
    if (val >= 50) return 'Goede basis';
    return 'Basis archief (RDW)';
  };

  const bar = (
    <div className="w-full bg-neutral-800 h-px relative">
      <div
        className="absolute left-0 -top-px h-0.5 bg-white transition-all duration-500"
        style={{ width: `${score}%` }}
      />
    </div>
  );

  if (size === 'sm') {
    return (
      <div className="space-y-2">
        <div className="flex items-baseline justify-between text-xs">
          <span className="text-neutral-500">Historie</span>
          <span className="text-neutral-200 tabular-nums">{score}%</span>
        </div>
        {bar}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-end justify-between gap-3">
        <div>
          <div className="text-xs uppercase tracking-[0.14em] text-neutral-500">Historie-score</div>
          <div className="mt-1 flex items-baseline gap-3">
            <span className="text-3xl font-light tracking-tight text-neutral-100 tabular-nums">{score}%</span>
            <span className="text-xs text-neutral-400">{getScoreLabel(score)}</span>
          </div>
        </div>
        <span className="text-xs text-neutral-500 text-right">Niet als spel, maar ter verificatie</span>
      </div>

      {bar}

      {showBreakdown && (
        <p className="text-xs text-neutral-500 leading-relaxed">
          Berekend aan de hand van geverifieerde RDW-gegevens, geregistreerde eigenaren, onderhoudsfacturen, tijdlijngebeurtenissen, modificaties en beeldmateriaal.
        </p>
      )}
    </div>
  );
}
