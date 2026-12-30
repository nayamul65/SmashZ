import { X } from 'lucide-react';
import type { MockTeam } from '../styleguide/mockData';
import { StatusBadge } from './StatusPill';

interface TeamDrawerProps {
  team: MockTeam | null;
  onClose: () => void;
  onSelectOpponent?: (teamId: string) => void;
}

export function TeamDrawer({ team, onClose, onSelectOpponent }: TeamDrawerProps) {
  if (!team) return null;

  const stats = [
    { label: 'P', value: team.played },
    { label: 'W', value: team.wins },
    { label: 'L', value: team.losses },
    { label: 'PF', value: team.pf },
    { label: 'PA', value: team.pa },
    { label: 'PD', value: team.pd > 0 ? `+${team.pd}` : team.pd },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center"
      role="dialog"
      aria-modal="true"
      aria-label={`${team.name} details`}
    >
      <div
        className="absolute inset-0 bg-ink/45"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="relative w-full max-w-lg bg-bg rounded-t-card border-t border-line max-h-[85vh] overflow-y-auto px-4 pt-3 pb-6">
        <div className="w-10 h-1 rounded-full bg-line mx-auto mb-3" aria-hidden="true" />

        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-display font-extrabold text-[28px] leading-tight uppercase text-ink">
              {team.name}
            </h2>
            <div className="mt-1.5 flex items-center gap-2 flex-wrap">
              <StatusBadge status={team.status} />
              <span className="text-[13px] text-muted">
                {team.players.join(' • ')}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close team drawer"
            className="min-w-[44px] min-h-[44px] rounded-btn flex items-center justify-center text-muted hover:text-ink hover:bg-surface active:bg-line/50"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="mt-4">
          <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-muted mb-1.5">
            Overall Stats • All Stages
          </p>
          <div className="grid grid-cols-6 border border-line rounded-card bg-surface divide-x divide-line">
            {stats.map((s) => (
              <div key={s.label} className="py-2.5 text-center">
                <div className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">
                  {s.label}
                </div>
                <div className="font-display font-bold text-[20px] leading-tight text-ink tabular-nums mt-0.5">
                  {s.value}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-5">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">
              Match History
            </h3>
            <span className="text-[10px] font-semibold uppercase tracking-[0.08em] px-2 py-0.5 rounded-pill bg-surface border border-line text-muted">
              All Stages
            </span>
          </div>
          <div className="divide-y divide-line border-t border-b border-line">
            {team.history.map((item) => (
              <div key={item.id} className="py-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <button
                    type="button"
                    onClick={() => onSelectOpponent?.(item.opponentId)}
                    className="text-[15px] font-semibold text-ink hover:underline active:text-emerald-brand truncate block"
                  >
                    vs {item.opponentName}
                  </button>
                  <div className="text-[12px] text-muted mt-0.5">
                    {item.stage}
                    {item.earlyReason ? ` • ${item.earlyReason}` : ''}
                  </div>
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                  <span className="font-display font-bold text-[20px] tabular-nums text-ink">
                    {item.scoreFor}–{item.scoreAgainst}
                  </span>
                  <span
                    className={`w-6 h-6 rounded-full inline-flex items-center justify-center text-[11px] font-bold ${
                      item.result === 'W'
                        ? 'bg-emerald-soft text-emerald-brand'
                        : 'bg-red-soft text-red-brand'
                    }`}
                  >
                    {item.result}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
