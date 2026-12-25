import type {
  LotteryPairing,
  Match,
  MatchStage,
  StandingsRow,
  StandingsSnapshot,
  Team,
  TeamStatus,
  TournamentState,
} from './types';

export const ROUND1_ORDER: [number, number][] = [
  [0, 1], // 1-2
  [2, 3], // 3-4
  [0, 4], // 1-5
  [1, 2], // 2-3
  [3, 4], // 4-5
  [0, 2], // 1-3
  [1, 3], // 2-4
  [2, 4], // 3-5
  [0, 3], // 1-4
  [1, 4], // 2-5
];

export const ROUND2_FOUR_TEAM_ORDER: [number, number][] = [
  [0, 1], // A-B
  [2, 3], // C-D
  [0, 2], // A-C
  [1, 3], // B-D
  [0, 3], // A-D
  [1, 2], // B-C
];

export const ROUND2_THREE_TEAM_ORDER: [number, number][] = [
  [0, 1],
  [1, 2],
  [0, 2],
];

export function normalizeTeams(
  inputs: { name?: string; players?: string[] }[],
): Team[] {
  const result: Team[] = [];
  for (let i = 0; i < 5; i++) {
    const raw = inputs[i] ?? {};
    const name = raw.name?.trim() || `Team ${i + 1}`;
    const playersRaw = (raw.players ?? []).map((p) => p.trim()).filter(Boolean);
    const players = playersRaw.length > 0 ? playersRaw : [`Player ${i + 1}A`];
    result.push({
      id: `t${i + 1}`,
      name,
      players,
      eliminatedInRound1: false,
    });
  }
  return result;
}

function createScheduledMatch(
  id: string,
  stage: MatchStage,
  matchOrder: number,
  teamAId: string,
  teamBId: string,
  court = 'Court 1',
  tiebreakerFor?: 'round1' | 'round2',
): Match {
  return {
    id,
    stage,
    matchOrder,
    court,
    teamAId,
    teamBId,
    status: 'scheduled',
    scoreA: 0,
    scoreB: 0,
    servingTeamId: teamAId,
    serverNumber: 1,
    firstPointScored: false,
    dropUsedA: false,
    dropUsedB: false,
    turnStartedAt14: false,
    winnerId: null,
    earlyDecision: false,
    earlyReason: null,
    updatedAt: new Date().toISOString(),
    tiebreakerFor,
    undoStack: [],
  };
}

export function generateRound1Matches(teams: Team[], court = 'Court 1'): Match[] {
  if (teams.length !== 5) {
    throw new Error('Round 1 requires exactly 5 teams.');
  }
  return ROUND1_ORDER.map(([aIdx, bIdx], i) =>
    createScheduledMatch(
      `r1-m${i + 1}`,
      'round1',
      i + 1,
      teams[aIdx].id,
      teams[bIdx].id,
      court,
    ),
  );
}

export function generateRound2Matches(
  qualifiedTeamIds: string[],
  startOrder: number,
  court = 'Court 1',
): Match[] {
  const order =
    qualifiedTeamIds.length === 4 ? ROUND2_FOUR_TEAM_ORDER : ROUND2_THREE_TEAM_ORDER;
  return order.map(([aIdx, bIdx], i) =>
    createScheduledMatch(
      `r2-m${i + 1}`,
      'round2',
      startOrder + i,
      qualifiedTeamIds[aIdx],
      qualifiedTeamIds[bIdx],
      court,
    ),
  );
}

export function generateFinalMatch(
  teamAId: string,
  teamBId: string,
  matchOrder: number,
  court = 'Court 1',
): Match {
  return createScheduledMatch('final-m1', 'final', matchOrder, teamAId, teamBId, court);
}

export function generateTiebreakerMatch(
  teamAId: string,
  teamBId: string,
  matchOrder: number,
  tiebreakerFor: 'round1' | 'round2',
  court = 'Court 1',
): Match {
  return createScheduledMatch(
    `tb-${tiebreakerFor}-${Date.now()}`,
    'tiebreaker',
    matchOrder,
    teamAId,
    teamBId,
    court,
    tiebreakerFor,
  );
}

export function computeStandings(
  teams: Team[],
  matches: Match[],
  stage: 'round1' | 'round2',
  pointsPerWin = 2,
): StandingsRow[] {
  const teamIds = new Set(teams.map((t) => t.id));
  const stageMatches = matches.filter(
    (m) => m.stage === stage && m.status === 'completed' && teamIds.has(m.teamAId) && teamIds.has(m.teamBId),
  );
  const tiebreakers = matches.filter(
    (m) =>
      m.stage === 'tiebreaker' &&
      m.tiebreakerFor === stage &&
      m.status === 'completed' &&
      m.winnerId !== null,
  );

  const map = new Map<string, StandingsRow>();
  for (const t of teams) {
    map.set(t.id, {
      teamId: t.id,
      teamName: t.name,
      played: 0,
      wins: 0,
      losses: 0,
      pf: 0,
      pa: 0,
      pd: 0,
      pts: 0,
    });
  }

  for (const m of stageMatches) {
    const a = map.get(m.teamAId);
    const b = map.get(m.teamBId);
    if (!a || !b) continue;
    a.played += 1;
    b.played += 1;
    a.pf += m.scoreA;
    a.pa += m.scoreB;
    b.pf += m.scoreB;
    b.pa += m.scoreA;

    if (m.winnerId === m.teamAId) {
      a.wins += 1;
      a.pts += pointsPerWin;
      b.losses += 1;
    } else if (m.winnerId === m.teamBId) {
      b.wins += 1;
      b.pts += pointsPerWin;
      a.losses += 1;
    }
  }

  const rows = Array.from(map.values()).map((r) => ({ ...r, pd: r.pf - r.pa }));

  const findTiebreakerWinner = (idA: string, idB: string): string | null => {
    for (let i = tiebreakers.length - 1; i >= 0; i--) {
      const tb = tiebreakers[i];
      if (
        (tb.teamAId === idA && tb.teamBId === idB) ||
        (tb.teamAId === idB && tb.teamBId === idA)
      ) {
        return tb.winnerId;
      }
    }
    return null;
  };

  const findHeadToHeadWinner = (idA: string, idB: string): string | null => {
    const h2h = stageMatches.find(
      (m) =>
        (m.teamAId === idA && m.teamBId === idB) ||
        (m.teamAId === idB && m.teamBId === idA),
    );
    return h2h?.winnerId ?? null;
  };

  rows.sort((a, b) => {
    // Completed tiebreaker between the two overrides everything else
    const tbWinner = findTiebreakerWinner(a.teamId, b.teamId);
    if (tbWinner === a.teamId) return -1;
    if (tbWinner === b.teamId) return 1;

    if (b.pts !== a.pts) return b.pts - a.pts;
    if (b.pd !== a.pd) return b.pd - a.pd;
    if (b.pf !== a.pf) return b.pf - a.pf;

    // 2-way head-to-head
    const h2hWinner = findHeadToHeadWinner(a.teamId, b.teamId);
    if (h2hWinner === a.teamId) return -1;
    if (h2hWinner === b.teamId) return 1;

    return a.teamName.localeCompare(b.teamName);
  });

  return rows;
}

export function isAllFiveTiedOnPoints(rows: StandingsRow[]): boolean {
  if (rows.length !== 5) return false;
  return rows.every((r) => r.pts === rows[0].pts);
}

export function createLotteryPairing(
  teams: Team[],
  randomFn: () => number = Math.random,
): LotteryPairing {
  if (teams.length !== 5) {
    throw new Error('Digital Lottery requires 5 teams.');
  }
  const ids = teams.map((t) => t.id);
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(randomFn() * (i + 1));
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }
  return {
    playInTeamAId: ids[0],
    playInTeamBId: ids[1],
    byeTeamIds: ids.slice(2),
  };
}

export function createRound1Snapshot(rows: StandingsRow[]): StandingsSnapshot {
  return {
    id: 'round1-snapshot',
    stage: 'round1',
    createdAt: new Date().toISOString(),
    rows: rows.map((r) => ({ ...r })),
  };
}

export function getTeamStatus(team: Team, state: TournamentState): TeamStatus {
  const finalMatch = state.matches.find((m) => m.stage === 'final');
  if (finalMatch) {
    if (finalMatch.status === 'completed' && finalMatch.winnerId === team.id) {
      return 'Champion';
    }
    if (finalMatch.teamAId === team.id || finalMatch.teamBId === team.id) {
      return 'Finalist';
    }
  }
  if (team.eliminatedInRound1) return 'Eliminated';
  if (
    state.config.currentStage === 'round2' ||
    state.config.currentStage === 'final' ||
    state.config.currentStage === 'completed'
  ) {
    const inR2 = state.matches.some(
      (m) => m.stage === 'round2' && (m.teamAId === team.id || m.teamBId === team.id),
    );
    if (inR2) return 'Round 2';
  }
  return 'Round 1';
}

export function stageLabel(stage: MatchStage, matchOrder: number): string {
  switch (stage) {
    case 'round1':
      return `Round 1 • Match ${matchOrder}`;
    case 'lottery_playin':
      return `Play-In • Match ${matchOrder}`;
    case 'round2':
      return `Round 2 • Match ${matchOrder}`;
    case 'final':
      return `Final • Match ${matchOrder}`;
    case 'tiebreaker':
      return `Tiebreaker • Match ${matchOrder}`;
  }
}
