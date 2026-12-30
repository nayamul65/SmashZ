import type { MockMatch } from '../styleguide/mockData';
import { MatchStatusChip } from './StatusPill';

interface ScheduleRowProps {
  match: MockMatch;
  stageBadge?: string;
  actionLabel?: string;
  onSelectTeam?: (teamId: string) => void;
  onStartNow?: (matchId: string) => void;
}

export function ScheduleRow({
  match,
  stageBadge,
  actionLabel,
  onSelectTeam,
  onStartNow,
}: ScheduleRowProps) {
  const isWinnerA = match.status === 'completed' && match.winnerId === match.teamAId;
  const isWinnerB = match.status === 'completed' && match.winnerId === match.teamBId;
  const hasPausedScore = match.status === 'scheduled' && (match.scoreA > 0 || match.scoreB > 0);
  const canTapA = Boolean(match.teamAId);
  const canTapB = Boolean(match.teamBId);

  return (
    <div className="py-3 border-b border-line flex items-center gap-3 min-h-[64px]">
      <div className="w-10 shrink-0 text-center space-y-0.5">
        <span className="font-display font-extrabold text-[24px] leading-none text-muted tabular-nums block">
          {stageBadge ? stageBadge : match.matchOrder}
        </span>
      </div>

      <div className="flex-1 min-w-0 space-y-1">
        <div className="flex items-center justify-between gap-2">
          {canTapA ? (
            <button
              type="button"
              onClick={() => onSelectTeam?.(match.teamAId)}
              className={`text-left text-[15px] truncate hover:underline active:text-emerald-brand min-h-[24px] ${
                isWinnerA ? 'font-bold text-ink' : 'font-medium text-ink/85'
              }`}
            >
              {match.teamAName}
            </button>
          ) : (
            <span className="text-left text-[15px] italic text-muted truncate min-h-[24px]">
              {match.teamAName}
            </span>
          )}
          <span
            className={`font-display text-[20px] leading-none tabular-nums w-7 text-right ${
              isWinnerA ? 'font-extrabold text-ink' : 'font-bold text-muted'
            }`}
          >
            {match.status === 'scheduled' && !hasPausedScore ? '-' : match.scoreA}
          </span>
        </div>

        <div className="flex items-center justify-between gap-2">
          {canTapB ? (
            <button
              type="button"
              onClick={() => onSelectTeam?.(match.teamBId)}
              className={`text-left text-[15px] truncate hover:underline active:text-emerald-brand min-h-[24px] ${
                isWinnerB ? 'font-bold text-ink' : 'font-medium text-ink/85'
              }`}
            >
              {match.teamBName}
            </button>
          ) : (
            <span className="text-left text-[15px] italic text-muted truncate min-h-[24px]">
              {match.teamBName}
            </span>
          )}
          <span
            className={`font-display text-[20px] leading-none tabular-nums w-7 text-right ${
              isWinnerB ? 'font-extrabold text-ink' : 'font-bold text-muted'
            }`}
          >
            {match.status === 'scheduled' && !hasPausedScore ? '-' : match.scoreB}
          </span>
        </div>
      </div>

      <div className="shrink-0 flex flex-col items-end gap-1.5">
        <MatchStatusChip status={match.status} />
        {onStartNow && (match.status === 'scheduled' || Boolean(actionLabel)) && (
          <button
            type="button"
            onClick={() => onStartNow(match.id)}
            className="min-h-[36px] px-2.5 rounded-btn bg-emerald-brand text-bg text-[11px] font-bold uppercase tracking-[0.04em] active:opacity-90 whitespace-nowrap"
          >
            {actionLabel ?? (hasPausedScore ? 'Resume' : 'Start Now')}
          </button>
        )}
      </div>
    </div>
  );
}
