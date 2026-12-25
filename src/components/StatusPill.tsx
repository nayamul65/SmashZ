import type { TeamStatus } from '../styleguide/mockData';

export function SyncPill({
  online = true,
  pendingCount = 0,
}: {
  online?: boolean;
  pendingCount?: number;
}) {
  if (online && pendingCount === 0) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-pill px-2.5 py-1 text-[11px] font-semibold bg-emerald-soft text-emerald-brand">
        <span className="w-2 h-2 rounded-full bg-emerald-brand" aria-hidden="true" />
        Online • Synced
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 rounded-pill px-2.5 py-1 text-[11px] font-semibold bg-amber-soft text-amber-brand tabular-nums">
      <span className="w-2 h-2 rounded-full bg-amber-brand" aria-hidden="true" />
      Offline • {pendingCount} pending
    </span>
  );
}

export function StatusBadge({ status }: { status: TeamStatus }) {
  const styles: Record<TeamStatus, string> = {
    'Round 1': 'bg-surface text-muted border border-line',
    'Round 2': 'bg-emerald-soft text-emerald-brand',
    Eliminated: 'bg-red-soft text-red-brand',
    Finalist: 'bg-ink text-bg',
    Champion: 'bg-emerald-brand text-bg',
  };

  return (
    <span
      className={`inline-flex items-center rounded-pill px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-[0.06em] ${styles[status]}`}
    >
      {status}
    </span>
  );
}

export function MatchStatusChip({
  status,
}: {
  status: 'scheduled' | 'live' | 'completed';
}) {
  if (status === 'live') {
    return (
      <span className="inline-flex items-center gap-1 rounded-pill px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.08em] bg-emerald-soft text-emerald-brand">
        <span className="w-1.5 h-1.5 rounded-full bg-emerald-brand live-dot" aria-hidden="true" />
        Live
      </span>
    );
  }
  if (status === 'completed') {
    return (
      <span className="inline-flex items-center rounded-pill px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.08em] bg-surface text-muted border border-line">
        Final
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-pill px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.08em] bg-amber-soft text-amber-brand">
      Next
    </span>
  );
}
