import { useState } from 'react';
import { Trophy } from 'lucide-react';

interface ChampionCardProps {
  teamName: string;
  finalScore: string;
  onSelectTeam?: () => void;
}

const CONFETTI = [
  { left: '15%', delay: '0ms', color: 'bg-emerald-brand' },
  { left: '30%', delay: '80ms', color: 'bg-ink' },
  { left: '48%', delay: '40ms', color: 'bg-amber-brand' },
  { left: '66%', delay: '110ms', color: 'bg-emerald-brand' },
  { left: '82%', delay: '60ms', color: 'bg-ink' },
];

export function ChampionCard({ teamName, finalScore, onSelectTeam }: ChampionCardProps) {
  const [burstKey, setBurstKey] = useState(0);

  return (
    <section
      aria-label="Tournament champion"
      className="relative rounded-card border border-line bg-surface p-6 text-center overflow-hidden"
    >
      <div className="pointer-events-none absolute inset-x-0 top-10 flex justify-center" key={burstKey}>
        {CONFETTI.map((piece, idx) => (
          <span
            key={idx}
            className={`confetti-piece absolute w-2 h-2 rounded-sm ${piece.color}`}
            style={{ left: piece.left, animationDelay: piece.delay }}
          />
        ))}
      </div>

      <div className="w-12 h-12 rounded-full bg-emerald-soft text-emerald-brand mx-auto flex items-center justify-center mb-3">
        <Trophy className="w-6 h-6" strokeWidth={2} />
      </div>

      <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">
        Tournament Champion
      </p>

      <button
        type="button"
        onClick={() => {
          setBurstKey((k) => k + 1);
          onSelectTeam?.();
        }}
        className="mt-1 font-display font-extrabold text-[40px] leading-none uppercase text-ink hover:underline"
      >
        {teamName}
      </button>

      <p className="mt-3 font-display font-bold text-[24px] leading-none text-emerald-brand tabular-nums">
        {finalScore}
      </p>
    </section>
  );
}
