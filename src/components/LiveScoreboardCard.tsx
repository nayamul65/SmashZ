import type { MockMatch } from '../styleguide/mockData';

interface LiveScoreboardCardProps {
  match: MockMatch;
  onSelectTeam?: (teamId: string) => void;
  upNextLabel?: string;
}

export function LiveScoreboardCard({
  match,
  onSelectTeam,
  upNextLabel,
}: LiveScoreboardCardProps) {
  const isServingA = match.servingTeamId === match.teamAId;
  const isServingB = match.servingTeamId === match.teamBId;
  const servingName = isServingA ? match.teamAName : match.teamBName;
  const dotCount = match.oneServeRule ? 1 : 2;

  return (
    <div className="space-y-2.5">
      <section
        aria-label="Live match scoreboard"
        className="rounded-card bg-ink text-bg p-4 relative overflow-hidden"
      >
        <div className="flex items-center justify-between gap-2 mb-4">
          <div className="text-[11px] font-semibold uppercase tracking-[0.08em] text-bg/70">
            {match.stageLabel} • {match.court}
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-pill px-2.5 py-0.5 bg-emerald-brand/20 text-emerald-brand text-[11px] font-bold uppercase tracking-[0.08em]">
            <span className="w-2 h-2 rounded-full bg-emerald-brand live-dot" aria-hidden="true" />
            Live
          </span>
        </div>

        <div className="grid grid-cols-[1fr_1px_1fr] items-stretch gap-3">
          {/* Team A */}
          <div className="flex flex-col items-center text-center relative pl-2">
            {isServingA && (
              <span
                aria-hidden="true"
                className="absolute left-0 top-1 bottom-1 w-1 rounded-full bg-emerald-brand"
              />
            )}
            <button
              type="button"
              onClick={() => onSelectTeam?.(match.teamAId)}
              className="min-h-[44px] flex flex-col items-center justify-center rounded-btn px-2 hover:bg-bg/10 active:bg-bg/15 transition-colors w-full"
            >
              <span className="text-[14px] font-semibold leading-tight text-bg truncate max-w-full">
                {match.teamAName}
              </span>
              <span className="mt-1 flex items-center gap-1 h-2.5" aria-hidden="true">
                {isServingA &&
                  Array.from({ length: dotCount }).map((_, idx) => (
                    <span
                      key={idx}
                      className={`w-2 h-2 rounded-full ${
                        idx < (match.serverNumber ?? 1) ? 'bg-emerald-brand' : 'bg-bg/25'
                      }`}
                    />
                  ))}
              </span>
            </button>
            <div
              key={`a-${match.scoreA}`}
              className="font-display font-extrabold text-score-live tabular-nums score-animate mt-1"
            >
              {match.scoreA}
            </div>
          </div>

          {/* Signature court center line with center tick */}
          <div className="court-divider" aria-hidden="true" />

          {/* Team B */}
          <div className="flex flex-col items-center text-center relative pr-2">
            {isServingB && (
              <span
                aria-hidden="true"
                className="absolute right-0 top-1 bottom-1 w-1 rounded-full bg-emerald-brand"
              />
            )}
            <button
              type="button"
              onClick={() => onSelectTeam?.(match.teamBId)}
              className="min-h-[44px] flex flex-col items-center justify-center rounded-btn px-2 hover:bg-bg/10 active:bg-bg/15 transition-colors w-full"
            >
              <span className="text-[14px] font-semibold leading-tight text-bg truncate max-w-full">
                {match.teamBName}
              </span>
              <span className="mt-1 flex items-center gap-1 h-2.5" aria-hidden="true">
                {isServingB &&
                  Array.from({ length: dotCount }).map((_, idx) => (
                    <span
                      key={idx}
                      className={`w-2 h-2 rounded-full ${
                        idx < (match.serverNumber ?? 1) ? 'bg-emerald-brand' : 'bg-bg/25'
                      }`}
                    />
                  ))}
              </span>
            </button>
            <div
              key={`b-${match.scoreB}`}
              className="font-display font-extrabold text-score-live tabular-nums score-animate mt-1"
            >
              {match.scoreB}
            </div>
          </div>
        </div>

        <div className="mt-4 pt-3 border-t border-bg/15 flex items-center justify-between gap-2 flex-wrap">
          <p className="text-[13px] font-medium text-bg/90 tabular-nums">
            Serve: <span className="font-semibold text-bg">{servingName}</span> • S{match.serverNumber ?? 1}
          </p>
          {match.oneServeRule && (
            <span className="inline-flex items-center rounded-pill px-2.5 py-0.5 bg-amber-brand text-ink text-[11px] font-bold uppercase tracking-[0.04em]">
              1-Serve Rule (14 pts)
            </span>
          )}
        </div>
      </section>

      {upNextLabel && (
        <div className="flex items-center justify-between px-3.5 py-2.5 rounded-card bg-surface border border-line">
          <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">
            Up Next
          </span>
          <span className="text-[14px] font-medium text-ink truncate ml-3">
            {upNextLabel}
          </span>
        </div>
      )}
    </div>
  );
}
