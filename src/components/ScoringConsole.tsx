import { MoreHorizontal, RotateCcw } from 'lucide-react';
import type { MockMatch } from '../styleguide/mockData';
import { LiveScoreboardCard } from './LiveScoreboardCard';

interface ScoringConsoleProps {
  match: MockMatch;
  onPoint: () => void;
  onSideOut: () => void;
  onUndo: () => void;
  onMore?: () => void;
  onSelectTeam?: (teamId: string) => void;
}

export function ScoringConsole({
  match,
  onPoint,
  onSideOut,
  onUndo,
  onMore,
  onSelectTeam,
}: ScoringConsoleProps) {
  return (
    <div className="space-y-3">
      <LiveScoreboardCard match={match} onSelectTeam={onSelectTeam} />

      <div className="space-y-2.5 pt-1">
        <button
          type="button"
          onClick={onPoint}
          className="w-full h-[88px] rounded-btn bg-emerald-brand text-bg font-display font-extrabold text-[24px] uppercase tracking-[0.02em] flex items-center justify-center active:opacity-90 active:scale-[0.99] transition-transform"
        >
          +1 Serving Team Scores
        </button>

        <button
          type="button"
          onClick={onSideOut}
          className="w-full h-[64px] rounded-btn bg-bg border-2 border-red-brand text-red-brand font-display font-bold text-[20px] uppercase tracking-[0.02em] flex items-center justify-center active:bg-red-soft transition-colors"
        >
          Service Lost / Side-Out
        </button>

        <div className="grid grid-cols-[1fr_auto] gap-2.5">
          <button
            type="button"
            onClick={onUndo}
            className="h-[56px] rounded-btn bg-surface border border-line text-ink font-semibold text-[15px] flex items-center justify-center gap-2 active:bg-line/60 transition-colors"
          >
            <RotateCcw className="w-4 h-4" />
            Undo
          </button>

          <button
            type="button"
            onClick={onMore}
            aria-label="More scoring options"
            className="h-[56px] px-4 rounded-btn bg-surface border border-line text-muted hover:text-ink font-semibold text-[15px] flex items-center justify-center gap-1.5 active:bg-line/60 transition-colors"
          >
            <MoreHorizontal className="w-5 h-5" />
            More
          </button>
        </div>
      </div>
    </div>
  );
}
