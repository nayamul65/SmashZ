import { useEffect, useState } from 'react';
import { ChevronLeft, Share2, X } from 'lucide-react';
import { AdminPinGate } from './components/AdminPinGate';
import { AppShell, type NavTab } from './components/AppShell';
import { ChampionCard } from './components/ChampionCard';
import { LiveScoreboardCard } from './components/LiveScoreboardCard';
import { PlayoffBracketView } from './components/PlayoffBracketView';
import { ScheduleRow } from './components/ScheduleRow';
import { ScoringConsole } from './components/ScoringConsole';
import { SponsorBadge } from './components/SponsorBadge';
import { StandingsTable } from './components/StandingsTable';
import { EmptyState } from './components/StateViews';
import { TeamDrawer } from './components/TeamDrawer';
import { getPlayoffPlacements, playoffMatchToMatch } from './domain/playoff';
import {
  declareEarlyWinner,
  scorePoint,
  setDirectFinalScore,
  sideOut as sideOutRule,
  undoLastAction,
} from './domain/scoring';
import { computeStandings, stageLabel } from './domain/scheduling';
import type { EarlyReason, Match, PlayoffMatchKey } from './domain/types';
import { AdminScreen } from './screens/AdminScreen';
import { TournamentHubScreen } from './screens/TournamentHubScreen';
import { useTournamentHub } from './state/useTournamentHub';
import { StyleguidePage } from './styleguide/StyleguidePage';
import { teamNameById, toDrawerTeam, toViewMatch, toViewStandings } from './utils/adapters';
import { ADMIN_UNLOCK_KEY, getActiveAdminPin } from './utils/adminPin';

export function App() {
  if (typeof window !== 'undefined' && window.location.pathname === '/styleguide') {
    return <StyleguidePage />;
  }

  return <TournamentApp />;
}

function getQueryTournamentSlug(): string | null {
  if (typeof window === 'undefined') return null;
  return new URLSearchParams(window.location.search).get('t');
}

function TournamentApp() {
  const [activePin, setActivePin] = useState<string>(getActiveAdminPin);
  const [pinUpdatedToast, setPinUpdatedToast] = useState(false);

  const {
    hub,
    activeTournament,
    state,
    online,
    pendingCount,
    selectTournament,
    createTournament,
    toggleArchiveTournament,
    setupAndStartRound1,
    resetTournament,
    beginMatch,
    point,
    sideOut,
    undo,
    setFinalScore,
    declareWinnerEarly,
    runDigitalLottery,
    updateTeam,
    importBackupState,
    generateAutoPlayoff,
    generateManualPlayoff,
    beginPlayoffScoring,
    updatePlayoffScoring,
    resetPlayoffMatch,
    cancelPlayoffMatch,
    syncAdminPin,
  } = useTournamentHub({
    onRemotePinChange: (pin) => setActivePin(pin),
  });

  const [view, setView] = useState<'hub' | 'tournament' | 'pin'>(() =>
    getQueryTournamentSlug() ? 'tournament' : 'hub',
  );
  const [activeTab, setActiveTab] = useState<NavTab>('live');
  const [tableRound, setTableRound] = useState<'r1' | 'r2'>('r1');
  const [scheduleFilter, setScheduleFilter] = useState<'all' | 'remaining' | 'done'>('all');
  const [selectedTeamId, setSelectedTeamId] = useState<string | null>(null);
  const [scheduleStartMatch, setScheduleStartMatch] = useState<Match | null>(null);
  const [activePlayoffKey, setActivePlayoffKey] = useState<PlayoffMatchKey | null>(null);
  const [playoffMoreOpen, setPlayoffMoreOpen] = useState(false);
  const [showPlayoffResetConfirm, setShowPlayoffResetConfirm] = useState(false);
  const [playoffDirectA, setPlayoffDirectA] = useState('15');
  const [playoffDirectB, setPlayoffDirectB] = useState('10');
  const [playoffDirectErr, setPlayoffDirectErr] = useState<string | null>(null);
  const [playoffEarlyReason, setPlayoffEarlyReason] = useState<EarlyReason>('Walkover / Forfeit');
  const [shareToast, setShareToast] = useState(false);

  const [adminUnlocked, setAdminUnlocked] = useState<boolean>(() => {
    try {
      return localStorage.getItem(ADMIN_UNLOCK_KEY) === '1';
    } catch {
      return false;
    }
  });

  // Sync URL ?t=<slug> on initial load
  useEffect(() => {
    const slug = getQueryTournamentSlug();
    if (slug) {
      const ok = selectTournament(slug);
      if (ok) setView('tournament');
    }
  }, [selectTournament]);

  const openTournament = (idOrSlug: string) => {
    const target = hub.tournaments.find((t) => t.id === idOrSlug || t.slug === idOrSlug);
    if (!target) return;
    selectTournament(target.id);
    setView('tournament');
    setActiveTab('live');
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('t', target.slug);
      window.history.replaceState({}, '', url.toString());
    }
  };

  const backToHub = () => {
    setView('hub');
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.delete('t');
      window.history.replaceState({}, '', url.toString());
    }
  };

  const handleUnlockAdmin = () => {
    setAdminUnlocked(true);
    try {
      localStorage.setItem(ADMIN_UNLOCK_KEY, '1');
    } catch {
      // Ignore storage errors
    }
    if (view === 'pin') setView('hub');
  };

  const handleLockAdmin = () => {
    setAdminUnlocked(false);
    try {
      localStorage.removeItem(ADMIN_UNLOCK_KEY);
    } catch {
      // Ignore storage errors
    }
  };

  const shareUrl =
    activeTournament && typeof window !== 'undefined'
      ? `${window.location.origin}/?t=${encodeURIComponent(activeTournament.slug)}`
      : '';

  const copyShareUrl = async () => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setShareToast(true);
      window.setTimeout(() => setShareToast(false), 2000);
    } catch {
      // Clipboard unavailable
    }
  };

  if (view === 'pin') {
    return (
      <div className="min-h-screen bg-bg text-ink px-4 pt-6 max-w-lg mx-auto">
        <button
          type="button"
          onClick={() => setView('hub')}
          className="min-h-[44px] px-2 -ml-2 rounded-btn text-[14px] font-semibold text-muted hover:text-ink inline-flex items-center gap-1"
        >
          <ChevronLeft className="w-4 h-4" />
          Back to Hub
        </button>
        <AdminPinGate expectedPin={activePin} onUnlock={handleUnlockAdmin} />
      </div>
    );
  }

  if (view === 'hub' || !activeTournament) {
    return (
      <TournamentHubScreen
        tournaments={hub.tournaments}
        isAdmin={adminUnlocked}
        onOpenTournament={openTournament}
        onOpenAdminUnlock={() => {
          if (adminUnlocked) {
            handleLockAdmin();
          } else {
            setView('pin');
          }
        }}
        onCreateTournament={(name, sponsor) => {
          const rec = createTournament(name, sponsor);
          openTournament(rec.id);
          setActiveTab('admin');
        }}
        onToggleArchive={toggleArchiveTournament}
      />
    );
  }

  const livePlayoffEntry = state.playoffBracket
    ? (['F', 'Q2', 'E', 'Q1'] as PlayoffMatchKey[])
        .map((k) => state.playoffBracket!.matches[k])
        .find((pm) => pm.status === 'live') ?? null
    : null;
  const liveMatch =
    state.matches.find((m) => m.status === 'live') ??
    (livePlayoffEntry ? playoffMatchToMatch(livePlayoffEntry) : null);
  const nextScheduled = state.matches.find((m) => m.status === 'scheduled') ?? null;
  const playoffPlacements = getPlayoffPlacements(state.playoffBracket);
  const finalMatch = state.matches.find((m) => m.stage === 'final') ?? null;
  const championId =
    playoffPlacements.championId ??
    (finalMatch && finalMatch.status === 'completed' ? finalMatch.winnerId : null);

  const r1Rows =
    state.round1Snapshot?.rows ??
    computeStandings(state.teams, state.matches, 'round1', state.config.pointsPerWin);
  const r2Teams = state.teams.filter((t) => !t.eliminatedInRound1);
  const r2Rows = computeStandings(
    r2Teams,
    state.matches,
    'round2',
    state.config.pointsPerWin,
  );

  // Build combined Schedule list covering ALL tournament matches (Round 1 + Playoffs)
  const playoffScheduleItems = state.playoffBracket
    ? (['Q1', 'E', 'Q2', 'F'] as PlayoffMatchKey[]).map((key, idx) => {
        const pm = state.playoffBracket!.matches[key];
        const m = playoffMatchToMatch(pm, state.matches.length + idx - 3);
        const viewMatch = {
          ...toViewMatch(m, state.teams),
          stageLabel: pm.label,
          teamAName: pm.teamAId ? teamNameById(state.teams, pm.teamAId) : 'TBD',
          teamBName: pm.teamBId ? teamNameById(state.teams, pm.teamBId) : 'TBD',
        };
        const isLocked = pm.status === 'locked' || !pm.teamAId || !pm.teamBId;
        const badge = key === 'F' ? 'FINAL' : key;
        const actionLabel = isLocked
          ? undefined
          : pm.status === 'scheduled'
          ? 'Start Now'
          : pm.status === 'live'
          ? 'Live'
          : 'Re-open / Edit';
        return {
          id: m.id,
          status: m.status,
          playoffKey: key,
          isLocked,
          badge,
          actionLabel,
          viewMatch,
        };
      })
    : [];

  const allScheduleItems = [
    ...state.matches.map((match) => ({
      id: match.id,
      status: match.status,
      playoffKey: null as PlayoffMatchKey | null,
      isLocked: false,
      badge: undefined as string | undefined,
      actionLabel: undefined as string | undefined,
      viewMatch: toViewMatch(match, state.teams),
    })),
    ...playoffScheduleItems,
  ];

  const filteredScheduleItems = allScheduleItems.filter((item) => {
    if (scheduleFilter === 'remaining') return item.status !== 'completed';
    if (scheduleFilter === 'done') return item.status === 'completed';
    return true;
  });

  const drawerTeam = selectedTeamId ? toDrawerTeam(selectedTeamId, state) : null;

  const TournamentHeader = (
    <div className="mb-4 pb-3 border-b border-line space-y-2">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <button
            type="button"
            onClick={backToHub}
            className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted hover:text-ink inline-flex items-center gap-0.5 mb-0.5"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            All Tournaments
          </button>
          <h2 className="font-display font-extrabold text-[22px] leading-tight uppercase text-ink truncate">
            {activeTournament.name}
          </h2>
        </div>

        <button
          type="button"
          onClick={copyShareUrl}
          aria-label="Copy shareable spectator link"
          className="min-w-[44px] min-h-[44px] rounded-btn border border-line bg-surface flex items-center justify-center text-ink shrink-0 active:bg-line/50"
        >
          <Share2 className="w-4 h-4" />
        </button>
      </div>

      <div className="flex items-center justify-between gap-2 flex-wrap">
        {activeTournament.sponsor && (
          <SponsorBadge sponsor={activeTournament.sponsor} compact />
        )}
        {shareToast && (
          <span className="text-[12px] font-semibold text-emerald-brand">
            Share link copied!
          </span>
        )}
      </div>
    </div>
  );

  return (
    <AppShell
      activeTab={activeTab}
      onTabChange={setActiveTab}
      online={online}
      pendingCount={pendingCount}
      isAdmin={adminUnlocked}
      onLockAdmin={handleLockAdmin}
    >
      {TournamentHeader}

      {activeTab === 'live' && (
        <div className="space-y-5">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">
              Courtside Scoreboard
            </p>
            <h1 className="font-display font-extrabold text-[32px] leading-[1.05] uppercase text-ink mt-0.5">
              Live
            </h1>
          </div>

          {championId ? (
            <div className="space-y-3">
              <ChampionCard
                teamName={teamNameById(state.teams, championId)}
                finalScore={
                  state.playoffBracket?.matches.F.sets.length
                    ? state.playoffBracket.matches.F.sets
                        .map((s) => `${s.a}–${s.b}`)
                        .join(' • ')
                    : finalMatch
                    ? `${finalMatch.scoreA} – ${finalMatch.scoreB}`
                    : 'Champion'
                }
                onSelectTeam={() => setSelectedTeamId(championId)}
              />
              {activeTournament.sponsor && (
                <div className="flex justify-center">
                  <SponsorBadge sponsor={activeTournament.sponsor} />
                </div>
              )}
            </div>
          ) : liveMatch ? (
            <LiveScoreboardCard
              match={toViewMatch(liveMatch, state.teams)}
              onSelectTeam={setSelectedTeamId}
              upNextLabel={
                nextScheduled
                  ? `${teamNameById(state.teams, nextScheduled.teamAId)} vs ${teamNameById(
                      state.teams,
                      nextScheduled.teamBId,
                    )}`
                  : undefined
              }
            />
          ) : state.config.currentStage === 'setup' ? (
            <div className="space-y-3">
              <EmptyState
                title="Tournament not started yet"
                description={
                  adminUnlocked
                    ? 'Open Admin to enter 5 teams and generate the Round 1 schedule.'
                    : 'The committee will start the matches shortly.'
                }
              />
              {adminUnlocked && (
                <button
                  type="button"
                  onClick={() => setActiveTab('admin')}
                  className="w-full h-[56px] rounded-btn bg-emerald-brand text-bg font-display font-bold text-[20px] uppercase active:opacity-90"
                >
                  Go to Admin Setup
                </button>
              )}
            </div>
          ) : (
            <EmptyState
              title="No match currently live"
              description={
                nextScheduled
                  ? `Up next: ${teamNameById(
                      state.teams,
                      nextScheduled.teamAId,
                    )} vs ${teamNameById(state.teams, nextScheduled.teamBId)}.`
                  : 'All scheduled matches are complete.'
              }
            />
          )}
        </div>
      )}

      {activeTab === 'schedule' && (
        <div className="space-y-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">
              Court 1 • Sequence
            </p>
            <h1 className="font-display font-extrabold text-[32px] leading-[1.05] uppercase text-ink mt-0.5">
              Schedule
            </h1>
          </div>

          {liveMatch && (
            <LiveScoreboardCard
              match={toViewMatch(liveMatch, state.teams)}
              onSelectTeam={setSelectedTeamId}
            />
          )}

          {/* Spectator Filter Pills: All | Remaining | Done */}
          <div
            role="tablist"
            aria-label="Filter matches"
            className="grid grid-cols-3 p-1 rounded-btn bg-surface border border-line"
          >
            {(
              [
                { id: 'all', label: `All (${allScheduleItems.length})` },
                {
                  id: 'remaining',
                  label: `Remaining (${allScheduleItems.filter((m) => m.status !== 'completed').length})`,
                },
                {
                  id: 'done',
                  label: `Done (${allScheduleItems.filter((m) => m.status === 'completed').length})`,
                },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={scheduleFilter === tab.id}
                onClick={() => setScheduleFilter(tab.id)}
                className={`min-h-[40px] rounded-[9px] text-[12px] font-semibold transition-colors ${
                  scheduleFilter === tab.id
                    ? 'bg-bg text-ink border border-line'
                    : 'text-muted hover:text-ink'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {filteredScheduleItems.length === 0 ? (
            <EmptyState
              title="No matches in this view"
              description="Try switching filter pills above."
            />
          ) : (
            <div className="border-t border-line">
              {filteredScheduleItems.map((item) => (
                <ScheduleRow
                  key={item.id}
                  match={item.viewMatch}
                  stageBadge={item.badge}
                  actionLabel={item.playoffKey ? item.actionLabel : undefined}
                  onSelectTeam={setSelectedTeamId}
                  onStartNow={
                    adminUnlocked && !item.isLocked
                      ? (id) => {
                          if (item.playoffKey) {
                            setActivePlayoffKey(item.playoffKey);
                          } else {
                            const target = state.matches.find((m) => m.id === id) ?? null;
                            setScheduleStartMatch(target);
                          }
                        }
                      : undefined
                  }
                />
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'tables' && (
        <div className="space-y-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">
              Standings & Playoffs
            </p>
            <h1 className="font-display font-extrabold text-[32px] leading-[1.05] uppercase text-ink mt-0.5">
              Tables
            </h1>
          </div>

          <div
            role="tablist"
            aria-label="Round standings"
            className="grid grid-cols-2 p-1 rounded-btn bg-surface border border-line"
          >
            <button
              type="button"
              role="tab"
              aria-selected={tableRound === 'r1'}
              onClick={() => setTableRound('r1')}
              className={`min-h-[44px] rounded-[9px] text-[14px] font-semibold transition-colors ${
                tableRound === 'r1' ? 'bg-bg text-ink border border-line' : 'text-muted'
              }`}
            >
              Round 1
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tableRound === 'r2'}
              onClick={() => setTableRound('r2')}
              className={`min-h-[44px] rounded-[9px] text-[14px] font-semibold transition-colors ${
                tableRound === 'r2' ? 'bg-bg text-ink border border-line' : 'text-muted'
              }`}
            >
              Round 2 Playoffs
            </button>
          </div>

          {tableRound === 'r1' ? (
            state.teams.length === 0 ? (
              <EmptyState
                title="No standings yet"
                description="Add 5 teams in Admin to begin Round 1."
              />
            ) : (
              <div className="space-y-2.5">
                <StandingsTable
                  teams={toViewStandings(r1Rows, state)}
                  qualifyingCount={4}
                  onSelectTeam={setSelectedTeamId}
                />
                <p className="text-[12px] text-muted">
                  Top 4 teams qualify for Round 2 Page Playoffs. Rank 5 is eliminated.
                </p>
              </div>
            )
          ) : state.playoffBracket ? (
            <PlayoffBracketView
              bracket={state.playoffBracket}
              teams={state.teams}
              sponsor={activeTournament.sponsor}
              isAdmin={adminUnlocked}
              onSelectTeam={setSelectedTeamId}
              onManageMatch={
                adminUnlocked ? (key) => setActivePlayoffKey(key) : undefined
              }
            />
          ) : state.matches.some((m) => m.stage === 'round2') ? (
            <StandingsTable
              teams={toViewStandings(r2Rows, state)}
              qualifyingCount={2}
              onSelectTeam={setSelectedTeamId}
            />
          ) : (
            <EmptyState
              title="Playoff bracket not generated yet"
              description={
                adminUnlocked
                  ? 'Complete Round 1 or use Auto-Generate / Manual Seed Override in Admin.'
                  : 'The Top 4 playoff bracket will appear here once Round 1 finishes.'
              }
            />
          )}
        </div>
      )}

      {activeTab === 'admin' &&
        (adminUnlocked ? (
          <AdminScreen
            state={state}
            shareUrl={shareUrl}
            onSetupStart={setupAndStartRound1}
            onReset={resetTournament}
            onStartMatch={beginMatch}
            onPoint={point}
            onSideOut={sideOut}
            onUndo={undo}
            onSetFinalScore={setFinalScore}
            onDeclareEarlyWinner={declareWinnerEarly}
            onRunLottery={() => runDigitalLottery()}
            onUpdateTeam={updateTeam}
            onImportBackup={importBackupState}
            onAutoPlayoff={() => {
              generateAutoPlayoff();
              setTableRound('r2');
              setActiveTab('tables');
            }}
            onManualPlayoff={(seeds) => {
              generateManualPlayoff(seeds);
              setTableRound('r2');
              setActiveTab('tables');
            }}
            onManagePlayoffMatch={(key) => setActivePlayoffKey(key)}
            onSelectTeam={setSelectedTeamId}
            onLock={handleLockAdmin}
            currentPin={activePin}
            onPinChanged={(newPin, lockNow) => {
              setActivePin(newPin);
              void syncAdminPin(newPin);
              setPinUpdatedToast(true);
              window.setTimeout(() => setPinUpdatedToast(false), 3000);
              if (lockNow) {
                handleLockAdmin();
              }
            }}
          />
        ) : (
          <div className="space-y-3">
            {pinUpdatedToast && (
              <div
                role="status"
                className="rounded-btn border border-emerald-brand/30 bg-emerald-soft px-3.5 py-2.5 text-[13px] font-semibold text-emerald-brand text-center"
              >
                Admin PIN updated. Enter your new PIN to unlock.
              </div>
            )}
            <AdminPinGate expectedPin={activePin} onUnlock={handleUnlockAdmin} />
          </div>
        ))}

      {scheduleStartMatch && adminUnlocked && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center"
          role="dialog"
          aria-modal="true"
        >
          <div
            className="absolute inset-0 bg-ink/45"
            onClick={() => setScheduleStartMatch(null)}
          />
          <div className="relative w-full max-w-lg bg-bg rounded-t-card border-t border-line p-5 space-y-4">
            <div className="space-y-1">
              <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">
                {stageLabel(scheduleStartMatch.stage, scheduleStartMatch.matchOrder)}
              </p>
              <h2 className="font-display font-extrabold text-[26px] uppercase text-ink">
                {liveMatch
                  ? 'Switch Live Match?'
                  : `Start Match ${scheduleStartMatch.matchOrder}?`}
              </h2>
            </div>

            {liveMatch && (
              <p className="text-[14px] text-amber-brand font-medium">
                Match {liveMatch.matchOrder} ({teamNameById(state.teams, liveMatch.teamAId)}{' '}
                {liveMatch.scoreA}–{liveMatch.scoreB}{' '}
                {teamNameById(state.teams, liveMatch.teamBId)}) is currently Live. Switching
                will pause it and preserve its score.
              </p>
            )}

            <div className="grid grid-cols-1 gap-2">
              {scheduleStartMatch.scoreA > 0 || scheduleStartMatch.scoreB > 0 ? (
                <button
                  type="button"
                  onClick={() => {
                    beginMatch(scheduleStartMatch.id, scheduleStartMatch.servingTeamId);
                    setScheduleStartMatch(null);
                    setActiveTab('admin');
                  }}
                  className="h-[56px] rounded-btn bg-emerald-brand text-bg font-display font-bold text-[20px] uppercase"
                >
                  Resume Match {scheduleStartMatch.matchOrder}
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      beginMatch(scheduleStartMatch.id, scheduleStartMatch.teamAId);
                      setScheduleStartMatch(null);
                      setActiveTab('admin');
                    }}
                    className="h-[56px] rounded-btn bg-emerald-brand text-bg font-display font-bold text-[20px] uppercase"
                  >
                    {teamNameById(state.teams, scheduleStartMatch.teamAId)} Serves First
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      beginMatch(scheduleStartMatch.id, scheduleStartMatch.teamBId);
                      setScheduleStartMatch(null);
                      setActiveTab('admin');
                    }}
                    className="h-[56px] rounded-btn bg-ink text-bg font-display font-bold text-[20px] uppercase"
                  >
                    {teamNameById(state.teams, scheduleStartMatch.teamBId)} Serves First
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => setScheduleStartMatch(null)}
                className="h-[56px] rounded-btn border border-line bg-surface font-semibold text-ink"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {activePlayoffKey && state.playoffBracket && adminUnlocked && (() => {
        const pm = state.playoffBracket.matches[activePlayoffKey];
        if (!pm || !pm.teamAId || !pm.teamBId) return null;
        const asMatch = playoffMatchToMatch(pm);
        const viewMatch = { ...toViewMatch(asMatch, state.teams), stageLabel: pm.label };
        const nameA = teamNameById(state.teams, pm.teamAId);
        const nameB = teamNameById(state.teams, pm.teamBId);

        return (
          <div
            className="fixed inset-0 z-50 flex flex-col bg-bg overflow-y-auto"
            role="dialog"
            aria-modal="true"
            aria-label={`${pm.label} live scoring`}
          >
            <div className="sticky top-0 z-10 h-topbar bg-bg border-b border-line px-4 flex items-center justify-between max-w-lg w-full mx-auto">
              <button
                type="button"
                onClick={() => {
                  setPlayoffMoreOpen(false);
                  setActivePlayoffKey(null);
                }}
                className="min-h-[44px] -ml-2 px-2 inline-flex items-center gap-1 text-[14px] font-semibold text-muted hover:text-ink"
              >
                <ChevronLeft className="w-4 h-4" />
                Back to Bracket
              </button>
              <span className="font-display font-extrabold text-[18px] uppercase text-ink">
                {pm.label}
              </span>
            </div>

            <div className="max-w-lg w-full mx-auto px-4 py-5 space-y-4">
              {pm.status === 'live' ? (
                <ScoringConsole
                  match={viewMatch}
                  onPoint={() =>
                    updatePlayoffScoring(activePlayoffKey, (m) => scorePoint(m, 15))
                  }
                  onSideOut={() => updatePlayoffScoring(activePlayoffKey, sideOutRule)}
                  onUndo={() => updatePlayoffScoring(activePlayoffKey, undoLastAction)}
                  onMore={() => {
                    setPlayoffDirectA(String(asMatch.scoreA || 15));
                    setPlayoffDirectB(String(asMatch.scoreB || 10));
                    setPlayoffDirectErr(null);
                    setPlayoffMoreOpen(true);
                  }}
                  onSelectTeam={setSelectedTeamId}
                />
              ) : (
                <div className="rounded-card border border-line bg-surface p-4 space-y-3">
                  <div className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">
                    {pm.status === 'scheduled'
                      ? 'Ready to Start • Single Game to 15'
                      : `Completed (${asMatch.scoreA}–${asMatch.scoreB}) • Re-open or Override`}
                  </div>
                  <div className="font-display font-extrabold text-[26px] leading-tight text-ink">
                    {nameA} vs {nameB}
                  </div>
                  <p className="text-[13px] text-muted">
                    Pick which team serves first to launch the live Round 1 scoring console:
                  </p>
                  <div className="grid grid-cols-1 gap-2">
                    <button
                      type="button"
                      onClick={() => beginPlayoffScoring(activePlayoffKey, pm.teamAId!)}
                      className="w-full h-[56px] rounded-btn bg-emerald-brand text-bg font-display font-bold text-[20px] uppercase active:opacity-90"
                    >
                      {nameA} Serves First
                    </button>
                    <button
                      type="button"
                      onClick={() => beginPlayoffScoring(activePlayoffKey, pm.teamBId!)}
                      className="w-full h-[56px] rounded-btn bg-ink text-bg font-display font-bold text-[20px] uppercase active:opacity-90"
                    >
                      {nameB} Serves First
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPlayoffDirectA(String(asMatch.scoreA || 15));
                        setPlayoffDirectB(String(asMatch.scoreB || 10));
                        setPlayoffDirectErr(null);
                        setPlayoffMoreOpen(true);
                      }}
                      className="w-full h-[52px] rounded-btn border border-line bg-bg text-ink font-semibold text-[14px]"
                    >
                      More Options (Walkover / Cancel / Direct Score)
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowPlayoffResetConfirm(true)}
                      className="w-full h-[52px] rounded-btn border border-red-brand text-red-brand font-semibold text-[14px] active:bg-red-soft"
                    >
                      Reset Match (0–0, Scheduled)
                    </button>
                  </div>
                </div>
              )}
            </div>

            {showPlayoffResetConfirm && (
              <div className="fixed inset-0 z-[70] flex items-end justify-center" role="dialog" aria-modal="true">
                <div className="absolute inset-0 bg-ink/45" onClick={() => setShowPlayoffResetConfirm(false)} />
                <div className="relative w-full max-w-lg bg-bg rounded-t-card border-t border-line p-5 space-y-4">
                  <h2 className="font-display font-extrabold text-[24px] uppercase text-ink">
                    Reset {pm.label}?
                  </h2>
                  <p className="text-[14px] text-muted">
                    This clears scores to <strong>0–0</strong>, resets status to <strong>SCHEDULED</strong>, clears serve/drop flags and undo history, and syncs to Supabase immediately.
                  </p>
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setShowPlayoffResetConfirm(false)}
                      className="h-[52px] rounded-btn border border-line bg-surface font-semibold text-ink"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        resetPlayoffMatch(activePlayoffKey);
                        setShowPlayoffResetConfirm(false);
                        setPlayoffMoreOpen(false);
                        setActivePlayoffKey(null);
                      }}
                      className="h-[52px] rounded-btn bg-red-brand text-bg font-semibold"
                    >
                      Confirm Reset
                    </button>
                  </div>
                </div>
              </div>
            )}

            {playoffMoreOpen && (
              <div className="fixed inset-0 z-[60] flex items-end justify-center" role="dialog" aria-modal="true">
                <div className="absolute inset-0 bg-ink/45" onClick={() => setPlayoffMoreOpen(false)} />
                <div className="relative w-full max-w-lg bg-bg rounded-t-card border-t border-line p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="font-display font-extrabold text-[24px] uppercase text-ink">
                      {pm.label} Options
                    </h2>
                    <button
                      type="button"
                      onClick={() => setPlayoffMoreOpen(false)}
                      className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-btn text-muted"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>

                  <div className="space-y-2">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">
                      Direct Final Score (Winner must be 15)
                    </p>
                    <div className="grid grid-cols-2 gap-2.5">
                      <input
                        type="number"
                        min={0}
                        max={15}
                        value={playoffDirectA}
                        onChange={(e) => setPlayoffDirectA(e.target.value)}
                        aria-label={`Score ${nameA}`}
                        className="h-[48px] rounded-btn border border-line bg-surface px-3 font-display font-bold text-[22px] text-ink tabular-nums"
                      />
                      <input
                        type="number"
                        min={0}
                        max={15}
                        value={playoffDirectB}
                        onChange={(e) => setPlayoffDirectB(e.target.value)}
                        aria-label={`Score ${nameB}`}
                        className="h-[48px] rounded-btn border border-line bg-surface px-3 font-display font-bold text-[22px] text-ink tabular-nums"
                      />
                    </div>
                    {playoffDirectErr && (
                      <p className="text-[13px] font-semibold text-red-brand">{playoffDirectErr}</p>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        try {
                          setPlayoffDirectErr(null);
                          updatePlayoffScoring(activePlayoffKey, (m) =>
                            setDirectFinalScore(m, Number(playoffDirectA), Number(playoffDirectB), 15),
                          );
                          setPlayoffMoreOpen(false);
                          setActivePlayoffKey(null);
                        } catch (err) {
                          setPlayoffDirectErr(err instanceof Error ? err.message : 'Invalid score.');
                        }
                      }}
                      className="w-full h-[52px] rounded-btn bg-emerald-brand text-bg font-semibold text-[15px]"
                    >
                      Save Final Score
                    </button>
                  </div>

                  <div className="border-t border-line pt-3 space-y-2">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">
                      Declare Winner Early / Walkover
                    </p>
                    <select
                      value={playoffEarlyReason}
                      onChange={(e) => setPlayoffEarlyReason(e.target.value as EarlyReason)}
                      className="w-full h-[46px] rounded-btn border border-line bg-surface px-3 text-[14px] text-ink"
                    >
                      <option value="Walkover / Forfeit">Walkover / Forfeit</option>
                      <option value="Injury / Retired">Injury / Retired</option>
                      <option value="Committee Decision">Committee Decision</option>
                    </select>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          updatePlayoffScoring(activePlayoffKey, (m) =>
                            declareEarlyWinner(m, pm.teamAId!, playoffEarlyReason),
                          );
                          setPlayoffMoreOpen(false);
                          setActivePlayoffKey(null);
                        }}
                        className="h-[48px] rounded-btn border border-red-brand text-red-brand text-[13px] font-semibold truncate px-2"
                      >
                        Win: {nameA}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          updatePlayoffScoring(activePlayoffKey, (m) =>
                            declareEarlyWinner(m, pm.teamBId!, playoffEarlyReason),
                          );
                          setPlayoffMoreOpen(false);
                          setActivePlayoffKey(null);
                        }}
                        className="h-[48px] rounded-btn border border-red-brand text-red-brand text-[13px] font-semibold truncate px-2"
                      >
                        Win: {nameB}
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        cancelPlayoffMatch(activePlayoffKey);
                        setPlayoffMoreOpen(false);
                        setActivePlayoffKey(null);
                      }}
                      className="w-full h-[46px] rounded-btn border border-amber-brand bg-amber-soft text-ink text-[13px] font-semibold"
                    >
                      Cancel Match (Higher Seed Advances)
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowPlayoffResetConfirm(true)}
                      className="w-full h-[46px] rounded-btn border border-red-brand text-red-brand text-[13px] font-semibold active:bg-red-soft"
                    >
                      Reset Match (0–0, Scheduled)
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        );
      })()}

      <TeamDrawer
        team={drawerTeam}
        onClose={() => setSelectedTeamId(null)}
        onSelectOpponent={(id) => setSelectedTeamId(id)}
      />
    </AppShell>
  );
}
