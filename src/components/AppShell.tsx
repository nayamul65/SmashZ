import { ReactNode } from 'react';
import { Activity, CalendarDays, ListOrdered, Lock, ShieldCheck } from 'lucide-react';
import { Wordmark } from './Wordmark';
import { SyncPill } from './StatusPill';

export type NavTab = 'live' | 'schedule' | 'tables' | 'admin';

interface AppShellProps {
  activeTab: NavTab;
  onTabChange: (tab: NavTab) => void;
  online?: boolean;
  pendingCount?: number;
  isAdmin?: boolean;
  onLockAdmin?: () => void;
  children: ReactNode;
}

const NAV_ITEMS: { id: NavTab; label: string; Icon: typeof Activity }[] = [
  { id: 'live', label: 'Live', Icon: Activity },
  { id: 'schedule', label: 'Schedule', Icon: CalendarDays },
  { id: 'tables', label: 'Tables', Icon: ListOrdered },
  { id: 'admin', label: 'Admin', Icon: ShieldCheck },
];

export function AppShell({
  activeTab,
  onTabChange,
  online = true,
  pendingCount = 0,
  isAdmin = false,
  onLockAdmin,
  children,
}: AppShellProps) {
  return (
    <div className="min-h-screen bg-bg text-ink">
      <header className="fixed top-0 inset-x-0 z-40 h-topbar bg-bg border-b border-line">
        <div className="max-w-lg mx-auto h-full px-4 flex items-center justify-between gap-2">
          <Wordmark />
          <div className="flex items-center gap-2 shrink-0">
            <SyncPill online={online} pendingCount={pendingCount} />
            {isAdmin && onLockAdmin && (
              <button
                type="button"
                onClick={onLockAdmin}
                aria-label="Lock Admin and return to spectator mode"
                className="min-h-[32px] px-2.5 rounded-pill border border-line bg-surface text-ink text-[11px] font-bold uppercase tracking-[0.04em] inline-flex items-center gap-1 active:bg-line/60"
              >
                <Lock className="w-3 h-3" />
                Lock
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-lg mx-auto pt-[calc(56px+20px)] pb-[calc(64px+28px+env(safe-area-inset-bottom))] px-4">
        {children}
      </main>

      <nav
        aria-label="Primary"
        className="fixed bottom-0 inset-x-0 z-40 bg-bg border-t border-line pb-safe-nav"
      >
        <div className="max-w-lg mx-auto h-bottomnav grid grid-cols-4">
          {NAV_ITEMS.map(({ id, label, Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onTabChange(id)}
                className={`relative flex flex-col items-center justify-center gap-1 min-h-[44px] transition-colors active:bg-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-emerald-brand ${
                  active ? 'text-ink' : 'text-muted hover:text-ink'
                }`}
              >
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute top-0 inset-x-4 h-[3px] bg-emerald-brand rounded-b-full"
                  />
                )}
                <Icon className="w-5 h-5" strokeWidth={active ? 2.25 : 1.75} />
                <span className="text-[11px] font-semibold leading-none">{label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
