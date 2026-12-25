import type { MockTeam } from '../styleguide/mockData';

interface StandingsTableProps {
  teams: MockTeam[];
  qualifyingCount?: number;
  onSelectTeam?: (teamId: string) => void;
}

export function StandingsTable({
  teams,
  qualifyingCount = 4,
  onSelectTeam,
}: StandingsTableProps) {
  return (
    <div className="w-full overflow-x-hidden">
      <div className="grid grid-cols-[28px_1fr_68px_38px_40px] items-center px-2 h-8 border-b border-line text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">
        <span>#</span>
        <span>Team</span>
        <span className="text-center">P W L</span>
        <span className="text-right">PD</span>
        <span className="text-right">PTS</span>
      </div>

      <div>
        {teams.map((team, idx) => {
          const rank = idx + 1;
          const qualifies = rank <= qualifyingCount;
          const isCutLine = rank === qualifyingCount && rank < teams.length;

          return (
            <div
              key={team.id}
              className={`grid grid-cols-[28px_1fr_68px_38px_40px] items-center px-2 h-[48px] relative ${
                isCutLine
                  ? 'border-b-2 border-dashed border-muted/60'
                  : 'border-b border-line'
              }`}
            >
              {qualifies && (
                <span
                  aria-hidden="true"
                  className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r-full bg-emerald-brand"
                />
              )}

              <span className="font-display font-bold text-[18px] leading-none tabular-nums text-muted pl-1">
                {rank}
              </span>

              <button
                type="button"
                onClick={() => onSelectTeam?.(team.id)}
                className="text-left text-[15px] font-semibold text-ink truncate pr-2 min-h-[44px] flex items-center hover:underline active:text-emerald-brand"
              >
                {team.name}
              </button>

              <span className="text-[13px] font-medium text-muted text-center tabular-nums">
                {team.played} {team.wins} {team.losses}
              </span>

              <span
                className={`text-[13px] font-semibold text-right tabular-nums ${
                  team.pd > 0
                    ? 'text-emerald-brand'
                    : team.pd < 0
                    ? 'text-red-brand'
                    : 'text-muted'
                }`}
              >
                {team.pd > 0 ? `+${team.pd}` : team.pd}
              </span>

              <span className="font-display font-extrabold text-[22px] leading-none text-right text-ink tabular-nums">
                {team.pts}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
