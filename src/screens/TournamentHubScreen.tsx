import { useState } from 'react';
import { Archive, ChevronRight, Lock, Plus, X } from 'lucide-react';
import { SponsorBadge } from '../components/SponsorBadge';
import { Wordmark } from '../components/Wordmark';
import type { SponsorInfo, TournamentRecord } from '../domain/types';

interface TournamentHubScreenProps {
  tournaments: TournamentRecord[];
  isAdmin: boolean;
  onOpenTournament: (id: string) => void;
  onOpenAdminUnlock: () => void;
  onCreateTournament: (name: string, sponsor?: SponsorInfo) => void;
  onToggleArchive: (id: string) => void;
}

export function TournamentHubScreen({
  tournaments,
  isAdmin,
  onOpenTournament,
  onOpenAdminUnlock,
  onCreateTournament,
  onToggleArchive,
}: TournamentHubScreenProps) {
  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState('');
  const [sponsorName, setSponsorName] = useState('');
  const [sponsorLogo, setSponsorLogo] = useState('');

  const handleCreate = () => {
    const sponsor: SponsorInfo | undefined = sponsorName.trim()
      ? {
          label: 'Sponsored by',
          name: sponsorName.trim(),
          logoUrl: sponsorLogo.trim(),
        }
      : undefined;
    onCreateTournament(name, sponsor);
    setName('');
    setSponsorName('');
    setSponsorLogo('');
    setShowCreate(false);
  };

  return (
    <div className="min-h-screen bg-bg text-ink">
      <header className="fixed top-0 inset-x-0 z-40 h-topbar bg-bg border-b border-line">
        <div className="max-w-lg mx-auto h-full px-4 flex items-center justify-between">
          <Wordmark />
          <button
            type="button"
            onClick={onOpenAdminUnlock}
            className={`min-h-[36px] px-3 rounded-pill text-[11px] font-bold uppercase tracking-[0.06em] inline-flex items-center gap-1.5 border ${
              isAdmin
                ? 'bg-emerald-soft border-emerald-brand/30 text-emerald-brand'
                : 'bg-surface border-line text-muted'
            }`}
          >
            <Lock className="w-3.5 h-3.5" />
            {isAdmin ? 'Admin Unlocked' : 'Committee PIN'}
          </button>
        </div>
      </header>

      <main className="max-w-lg mx-auto pt-[calc(56px+20px)] pb-10 px-4 space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">
              Tournament Hub
            </p>
            <h1 className="font-display font-extrabold text-[32px] leading-[1.05] uppercase text-ink mt-0.5">
              All Tournaments
            </h1>
          </div>

          {isAdmin && (
            <button
              type="button"
              onClick={() => setShowCreate(true)}
              className="min-h-[44px] px-3.5 rounded-btn bg-emerald-brand text-bg text-[13px] font-bold uppercase tracking-[0.04em] inline-flex items-center gap-1.5 shrink-0 active:opacity-90"
            >
              <Plus className="w-4 h-4" />
              New
            </button>
          )}
        </div>

        <div className="space-y-3">
          {tournaments.map((t) => {
            const totalMatches = t.data.matches.length;
            const doneMatches = t.data.matches.filter(
              (m) => m.status === 'completed',
            ).length;
            const liveCount = t.data.matches.filter((m) => m.status === 'live').length;

            return (
              <div
                key={t.id}
                className="rounded-card border border-line bg-bg p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => onOpenTournament(t.id)}
                    className="flex-1 text-left min-w-0 space-y-1.5"
                  >
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className={`rounded-pill px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.06em] ${
                          t.status === 'active'
                            ? 'bg-emerald-soft text-emerald-brand'
                            : 'bg-surface text-muted border border-line'
                        }`}
                      >
                        {t.status === 'active' ? 'Active' : 'Archived'}
                      </span>
                      {liveCount > 0 && (
                        <span className="inline-flex items-center gap-1 rounded-pill px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.06em] bg-emerald-brand text-bg">
                          <span className="w-1.5 h-1.5 rounded-full bg-bg live-dot" />
                          Live Now
                        </span>
                      )}
                    </div>

                    <h2 className="font-display font-extrabold text-[24px] leading-tight uppercase text-ink">
                      {t.name}
                    </h2>

                    <p className="text-[13px] text-muted tabular-nums">
                      {t.data.teams.length} teams • {doneMatches} / {totalMatches} matches done
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => onOpenTournament(t.id)}
                    aria-label={`Open ${t.name}`}
                    className="min-w-[44px] min-h-[44px] rounded-btn bg-surface border border-line flex items-center justify-center text-ink shrink-0 active:bg-line/50"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </div>

                {(t.sponsor || isAdmin) && (
                  <div className="pt-2 border-t border-line flex items-center justify-between gap-2 flex-wrap">
                    <div>{t.sponsor && <SponsorBadge sponsor={t.sponsor} compact />}</div>
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => onToggleArchive(t.id)}
                        className="min-h-[36px] px-2.5 rounded-btn border border-line bg-surface text-[12px] font-semibold text-muted hover:text-ink inline-flex items-center gap-1.5"
                      >
                        <Archive className="w-3.5 h-3.5" />
                        {t.status === 'active' ? 'Archive' : 'Unarchive'}
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </main>

      {showCreate && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center"
          role="dialog"
          aria-modal="true"
        >
          <div
            className="absolute inset-0 bg-ink/45"
            onClick={() => setShowCreate(false)}
          />
          <div className="relative w-full max-w-lg bg-bg rounded-t-card border-t border-line p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display font-extrabold text-[26px] uppercase text-ink">
                New Tournament
              </h2>
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                aria-label="Close new tournament modal"
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-btn text-muted"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3">
              <label className="block space-y-1">
                <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">
                  Tournament Name
                </span>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Winter Smash Cup"
                  className="w-full min-h-[48px] rounded-btn border border-line bg-surface px-3.5 text-[15px] text-ink focus:outline-none focus:border-emerald-brand"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">
                  Sponsor Name (Optional)
                </span>
                <input
                  type="text"
                  value={sponsorName}
                  onChange={(e) => setSponsorName(e.target.value)}
                  placeholder="e.g. Learnplus"
                  className="w-full min-h-[44px] rounded-btn border border-line bg-surface px-3.5 text-[14px] text-ink focus:outline-none focus:border-emerald-brand"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">
                  Sponsor Logo URL (Optional)
                </span>
                <input
                  type="text"
                  value={sponsorLogo}
                  onChange={(e) => setSponsorLogo(e.target.value)}
                  placeholder="/learnplus-logo.jpeg"
                  className="w-full min-h-[44px] rounded-btn border border-line bg-surface px-3.5 text-[14px] text-ink focus:outline-none focus:border-emerald-brand"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="h-[56px] rounded-btn border border-line bg-surface font-semibold text-ink"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleCreate}
                className="h-[56px] rounded-btn bg-emerald-brand text-bg font-semibold"
              >
                Create Tournament
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
