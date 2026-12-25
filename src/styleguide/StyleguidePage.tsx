import { useState, type ReactNode } from 'react';
import { AppShell, type NavTab } from '../components/AppShell';
import { LiveScoreboardCard } from '../components/LiveScoreboardCard';
import { ScheduleRow } from '../components/ScheduleRow';
import { StandingsTable } from '../components/StandingsTable';
import { TeamDrawer } from '../components/TeamDrawer';
import { ScoringConsole } from '../components/ScoringConsole';
import { ChampionCard } from '../components/ChampionCard';
import { EmptyState, ErrorState, LoadingState } from '../components/StateViews';
import { StatusBadge, SyncPill } from '../components/StatusPill';
import { MOCK_LIVE_MATCH, MOCK_SCHEDULE, MOCK_TEAMS, type MockMatch } from './mockData';

function SectionHeader({ title }: { title: string }) {
  return (
    <h2 className="font-display font-extrabold text-[32px] leading-[1.05] uppercase text-ink mb-3">
      {title}
    </h2>
  );
}

function Label({ children }: { children: ReactNode }) {
  return (
    <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted mb-2">
      {children}
    </p>
  );
}

export function StyleguidePage() {
  const [activeTab, setActiveTab] = useState<NavTab>('live');
  const [online, setOnline] = useState(true);
  const [tableRound, setTableRound] = useState<'r1' | 'r2'>('r1');
  const [selectedTeamId, setSelectedTeamId] = useState<string | null>(null);
  const [consoleMatch, setConsoleMatch] = useState<MockMatch>({
    ...MOCK_LIVE_MATCH,
    scoreA: 13,
    scoreB: 12,
    oneServeRule: false,
  });
  const [history, setHistory] = useState<MockMatch[]>([]);

  const selectedTeam = MOCK_TEAMS.find((t) => t.id === selectedTeamId) ?? null;

  const handlePoint = () => {
    setHistory((h) => [...h, consoleMatch]);
    setConsoleMatch((m) => {
      const servingA = m.servingTeamId === m.teamAId;
      const nextA = servingA ? Math.min(15, m.scoreA + 1) : m.scoreA;
      const nextB = servingA ? m.scoreB : Math.min(15, m.scoreB + 1);
      const nextOneServe = nextA === 14 || nextB === 14;
      return { ...m, scoreA: nextA, scoreB: nextB, oneServeRule: nextOneServe };
    });
  };

  const handleSideOut = () => {
    setHistory((h) => [...h, consoleMatch]);
    setConsoleMatch((m) => {
      if (m.oneServeRule || m.serverNumber === 2) {
        return {
          ...m,
          servingTeamId: m.servingTeamId === m.teamAId ? m.teamBId : m.teamAId,
          serverNumber: 1,
        };
      }
      return { ...m, serverNumber: 2 };
    });
  };

  const handleUndo = () => {
    setHistory((h) => {
      if (h.length === 0) return h;
      const prev = h[h.length - 1];
      setConsoleMatch(prev);
      return h.slice(0, -1);
    });
  };

  const r2Teams = MOCK_TEAMS.slice(0, 4);

  return (
    <AppShell
      activeTab={activeTab}
      onTabChange={setActiveTab}
      online={online}
      pendingCount={online ? 0 : 3}
    >
      <div className="space-y-10 pb-4">
        {/* Intro / Sync Toggle */}
        <section>
          <Label>Courtside Scoreboard • /styleguide</Label>
          <h1 className="font-display font-extrabold text-[32px] leading-[1.05] uppercase text-ink">
            Design System
          </h1>
          <p className="text-[15px] text-muted mt-1.5">
            Tap any team name anywhere below to open the team drawer.
          </p>

          <div className="mt-3 flex items-center gap-2 flex-wrap">
            <SyncPill online={true} pendingCount={0} />
            <SyncPill online={false} pendingCount={3} />
            <button
              type="button"
              onClick={() => setOnline((v) => !v)}
              className="min-h-[36px] px-3 rounded-btn border border-line bg-surface text-[12px] font-semibold text-ink active:bg-line/50"
            >
              Toggle header sync
            </button>
          </div>
        </section>

        {/* Live Card */}
        <section>
          <SectionHeader title="Live Match" />
          <LiveScoreboardCard
            match={MOCK_LIVE_MATCH}
            onSelectTeam={setSelectedTeamId}
            upNextLabel="Net Ninjas vs Drop Shotters"
          />
        </section>

        {/* Schedule Rows */}
        <section>
          <SectionHeader title="Schedule" />
          <div className="border-t border-line">
            {MOCK_SCHEDULE.map((match) => (
              <ScheduleRow
                key={match.id}
                match={match}
                onSelectTeam={setSelectedTeamId}
              />
            ))}
          </div>
        </section>

        {/* Standings Table */}
        <section>
          <SectionHeader title="Tables" />
          <div
            role="tablist"
            aria-label="Round standings"
            className="grid grid-cols-2 p-1 rounded-btn bg-surface border border-line mb-3"
          >
            <button
              type="button"
              role="tab"
              aria-selected={tableRound === 'r1'}
              onClick={() => setTableRound('r1')}
              className={`min-h-[40px] rounded-[9px] text-[14px] font-semibold transition-colors ${
                tableRound === 'r1'
                  ? 'bg-bg text-ink border border-line'
                  : 'text-muted hover:text-ink'
              }`}
            >
              Round 1
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tableRound === 'r2'}
              onClick={() => setTableRound('r2')}
              className={`min-h-[40px] rounded-[9px] text-[14px] font-semibold transition-colors ${
                tableRound === 'r2'
                  ? 'bg-bg text-ink border border-line'
                  : 'text-muted hover:text-ink'
              }`}
            >
              Round 2
            </button>
          </div>

          <StandingsTable
            teams={tableRound === 'r1' ? MOCK_TEAMS : r2Teams}
            qualifyingCount={tableRound === 'r1' ? 4 : 2}
            onSelectTeam={setSelectedTeamId}
          />
        </section>

        {/* Scoring Console */}
        <section>
          <SectionHeader title="Scoring Console" />
          <Label>Interactive preview ({history.length} undo steps)</Label>
          <ScoringConsole
            match={consoleMatch}
            onPoint={handlePoint}
            onSideOut={handleSideOut}
            onUndo={handleUndo}
            onSelectTeam={setSelectedTeamId}
          />
        </section>

        {/* Team Status Badges */}
        <section>
          <Label>Team Status Badges</Label>
          <div className="flex items-center gap-2 flex-wrap">
            <StatusBadge status="Round 1" />
            <StatusBadge status="Round 2" />
            <StatusBadge status="Eliminated" />
            <StatusBadge status="Finalist" />
            <StatusBadge status="Champion" />
          </div>
        </section>

        {/* Champion */}
        <section>
          <SectionHeader title="Champion" />
          <ChampionCard
            teamName="Shuttle Kings"
            finalScore="15 – 12"
            onSelectTeam={() => setSelectedTeamId('t1')}
          />
        </section>

        {/* States */}
        <section className="space-y-3">
          <SectionHeader title="States" />
          <EmptyState
            title="No live match yet"
            description="The committee will start Match 1 shortly."
          />
          <LoadingState />
          <ErrorState
            message="Could not reach the scoreboard feed. Showing last synced data."
            onRetry={() => setOnline(true)}
          />
        </section>
      </div>

      <TeamDrawer
        team={selectedTeam}
        onClose={() => setSelectedTeamId(null)}
        onSelectOpponent={(id) => setSelectedTeamId(id)}
      />
    </AppShell>
  );
}
