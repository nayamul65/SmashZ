import type {
  Match,
  PlayoffBracket,
  PlayoffMatch,
  PlayoffMatchKey,
  PlayoffSetScore,
  Team,
} from './types';

export const PLAYOFF_TARGET_POINTS = 15;
export const PLAYOFF_CAP_POINTS = 15;

/**
 * Determine winner of a single game to 15 (no deuce, cannot end in a tie).
 * Matches the exact same single-game format as Round 1.
 */
export function getPlayoffSetWinner(a: number, b: number): 'A' | 'B' | null {
  if (!Number.isInteger(a) || !Number.isInteger(b)) return null;
  if (a < 0 || b < 0 || a > PLAYOFF_CAP_POINTS || b > PLAYOFF_CAP_POINTS) return null;
  if (a === b) return null;

  if (a === PLAYOFF_TARGET_POINTS && b < PLAYOFF_TARGET_POINTS) return 'A';
  if (b === PLAYOFF_TARGET_POINTS && a < PLAYOFF_TARGET_POINTS) return 'B';

  return null;
}

/**
 * Validate whether a single-game score is legal (integers 0–15, not 15–15).
 */
export function isValidPlayoffSetScore(a: number, b: number): boolean {
  if (!Number.isInteger(a) || !Number.isInteger(b)) return false;
  if (a < 0 || b < 0 || a > PLAYOFF_CAP_POINTS || b > PLAYOFF_CAP_POINTS) return false;
  if (a === PLAYOFF_TARGET_POINTS && b === PLAYOFF_TARGET_POINTS) return false;
  return true;
}

export function getSetsWon(sets: PlayoffSetScore[]): { a: number; b: number } {
  const first = sets[0];
  if (!first) return { a: 0, b: 0 };
  const w = getPlayoffSetWinner(first.a, first.b);
  if (w === 'A') return { a: 1, b: 0 };
  if (w === 'B') return { a: 0, b: 1 };
  return { a: 0, b: 0 };
}

export function getPlayoffGameScore(match: PlayoffMatch): PlayoffSetScore {
  const first = match.sets[0];
  if (!first) return { a: 0, b: 0 };
  return { a: first.a, b: first.b };
}

/**
 * League-stage tiebreaker seeding order for Round 2 Top 4:
 * 1. Total match wins / points
 * 2. Head-to-head result (2-way)
 * 3. Set/game difference (wins - losses across completed matches)
 * 4. Point difference (PF - PA)
 */
export function computePlayoffSeeds(
  teams: Team[],
  matches: Match[],
  pointsPerWin = 2,
): string[] {
  const stageMatches = matches.filter(
    (m) => m.stage === 'round1' && m.status === 'completed',
  );

  interface SeedStat {
    teamId: string;
    name: string;
    wins: number;
    losses: number;
    pts: number;
    pf: number;
    pa: number;
    pd: number;
    gd: number;
  }

  const stats = new Map<string, SeedStat>();
  for (const t of teams) {
    stats.set(t.id, {
      teamId: t.id,
      name: t.name,
      wins: 0,
      losses: 0,
      pts: 0,
      pf: 0,
      pa: 0,
      pd: 0,
      gd: 0,
    });
  }

  for (const m of stageMatches) {
    const a = stats.get(m.teamAId);
    const b = stats.get(m.teamBId);
    if (!a || !b) continue;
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

  const list = Array.from(stats.values()).map((s) => ({
    ...s,
    pd: s.pf - s.pa,
    gd: s.wins - s.losses,
  }));

  const h2hWinner = (idA: string, idB: string): string | null => {
    const found = stageMatches.find(
      (m) =>
        (m.teamAId === idA && m.teamBId === idB) ||
        (m.teamAId === idB && m.teamBId === idA),
    );
    return found?.winnerId ?? null;
  };

  list.sort((a, b) => {
    if (b.pts !== a.pts) return b.pts - a.pts;
    if (b.wins !== a.wins) return b.wins - a.wins;

    const h2h = h2hWinner(a.teamId, b.teamId);
    if (h2h === a.teamId) return -1;
    if (h2h === b.teamId) return 1;

    if (b.gd !== a.gd) return b.gd - a.gd;
    if (b.pd !== a.pd) return b.pd - a.pd;
    return a.name.localeCompare(b.name);
  });

  return list.slice(0, 4).map((s) => s.teamId);
}

function isFinishedStatus(status: PlayoffMatch['status']): boolean {
  return status === 'completed' || status === 'walkover' || status === 'canceled';
}

function getSeedOfTeam(bracket: PlayoffBracket, teamId: string | null): number | null {
  if (!teamId) return null;
  const idx = bracket.seeds.indexOf(teamId);
  return idx >= 0 ? idx + 1 : null;
}

/**
 * Normalize legacy Best-of-3 / false-walkover playoff records so any match
 * that already has a valid 15-point single-game score (e.g. Q1: 10–15, Q2: 15–8)
 * displays cleanly as a normal COMPLETED/FINAL match with no Walkover badge.
 */
export function normalizePlayoffBracket(bracket: PlayoffBracket): PlayoffBracket {
  const keys: PlayoffMatchKey[] = ['Q1', 'E', 'Q2', 'F'];
  const matches = { ...bracket.matches };

  for (const key of keys) {
    const m = matches[key];
    if (!m) continue;
    const first = m.sets?.[0];
    if (!first) continue;

    const collapsedSets = [{ a: first.a, b: first.b }];
    const winnerSide = getPlayoffSetWinner(first.a, first.b);

    if (winnerSide && m.teamAId && m.teamBId) {
      const winnerId = winnerSide === 'A' ? m.teamAId : m.teamBId;
      const loserId = winnerSide === 'A' ? m.teamBId : m.teamAId;
      matches[key] = {
        ...m,
        sets: collapsedSets,
        status: m.status === 'canceled' ? 'canceled' : 'completed',
        winnerId,
        loserId,
        reason: m.status === 'canceled' ? m.reason : null,
      };
    } else if (m.sets.length > 1) {
      matches[key] = {
        ...m,
        sets: collapsedSets,
      };
    }
  }

  return recalculatePlayoffBracket({ ...bracket, matches });
}

export function createPlayoffBracket(
  seeds: [string, string, string, string],
  mode: 'auto' | 'manual' = 'auto',
): PlayoffBracket {
  if (new Set(seeds).size !== 4) {
    throw new Error('Playoff bracket requires 4 distinct teams.');
  }
  const now = new Date().toISOString();

  return {
    seeds: [...seeds] as [string, string, string, string],
    mode,
    generatedAt: now,
    matches: {
      Q1: {
        key: 'Q1',
        label: 'Qualifier 1',
        teamAId: seeds[0],
        teamBId: seeds[1],
        seedA: 1,
        seedB: 2,
        status: 'scheduled',
        sets: [],
        winnerId: null,
        loserId: null,
        reason: null,
        dependencyLabel: null,
        updatedAt: now,
      },
      E: {
        key: 'E',
        label: 'Eliminator',
        teamAId: seeds[2],
        teamBId: seeds[3],
        seedA: 3,
        seedB: 4,
        status: 'scheduled',
        sets: [],
        winnerId: null,
        loserId: null,
        reason: null,
        dependencyLabel: null,
        updatedAt: now,
      },
      Q2: {
        key: 'Q2',
        label: 'Qualifier 2',
        teamAId: null,
        teamBId: null,
        seedA: null,
        seedB: null,
        status: 'locked',
        sets: [],
        winnerId: null,
        loserId: null,
        reason: null,
        dependencyLabel: 'Waiting for Q1 & E',
        updatedAt: now,
      },
      F: {
        key: 'F',
        label: 'Final',
        teamAId: null,
        teamBId: null,
        seedA: null,
        seedB: null,
        status: 'locked',
        sets: [],
        winnerId: null,
        loserId: null,
        reason: null,
        dependencyLabel: 'Waiting for Q1 & Q2',
        updatedAt: now,
      },
    },
  };
}

/**
 * Propagate Q1 & E winners/losers into Q2, and Q1 & Q2 winners into Final.
 * Keeps Q2 locked until both Q1 and E are finished, and Final locked until
 * both Q1 and Q2 are finished.
 */
export function recalculatePlayoffBracket(bracket: PlayoffBracket): PlayoffBracket {
  const q1 = bracket.matches.Q1;
  const e = bracket.matches.E;
  let q2 = { ...bracket.matches.Q2 };
  let f = { ...bracket.matches.F };
  const now = new Date().toISOString();

  const q1Done = isFinishedStatus(q1.status) && Boolean(q1.winnerId) && Boolean(q1.loserId);
  const eDone = isFinishedStatus(e.status) && Boolean(e.winnerId) && Boolean(e.loserId);

  if (q1Done && eDone) {
    const expectedA = q1.loserId;
    const expectedB = e.winnerId;
    const teamsChanged = q2.teamAId !== expectedA || q2.teamBId !== expectedB;

    q2.teamAId = expectedA;
    q2.teamBId = expectedB;
    q2.seedA = getSeedOfTeam(bracket, expectedA);
    q2.seedB = getSeedOfTeam(bracket, expectedB);
    q2.dependencyLabel = null;

    if (q2.status === 'locked' || teamsChanged) {
      q2.status = 'scheduled';
      q2.sets = [];
      q2.winnerId = null;
      q2.loserId = null;
      q2.reason = null;
      q2.updatedAt = now;
    }
  } else {
    q2 = {
      ...q2,
      teamAId: q1Done ? q1.loserId : null,
      teamBId: eDone ? e.winnerId : null,
      seedA: q1Done ? getSeedOfTeam(bracket, q1.loserId) : null,
      seedB: eDone ? getSeedOfTeam(bracket, e.winnerId) : null,
      status: 'locked',
      sets: [],
      winnerId: null,
      loserId: null,
      reason: null,
      dependencyLabel: 'Waiting for Q1 & E',
      updatedAt: now,
    };
  }

  const q2Done = isFinishedStatus(q2.status) && Boolean(q2.winnerId) && Boolean(q2.loserId);

  if (q1Done && q2Done) {
    const expectedA = q1.winnerId;
    const expectedB = q2.winnerId;
    const teamsChanged = f.teamAId !== expectedA || f.teamBId !== expectedB;

    f.teamAId = expectedA;
    f.teamBId = expectedB;
    f.seedA = getSeedOfTeam(bracket, expectedA);
    f.seedB = getSeedOfTeam(bracket, expectedB);
    f.dependencyLabel = null;

    if (f.status === 'locked' || teamsChanged) {
      f.status = 'scheduled';
      f.sets = [];
      f.winnerId = null;
      f.loserId = null;
      f.reason = null;
      f.updatedAt = now;
    }
  } else {
    f = {
      ...f,
      teamAId: q1Done ? q1.winnerId : null,
      teamBId: q2Done ? q2.winnerId : null,
      seedA: q1Done ? getSeedOfTeam(bracket, q1.winnerId) : null,
      seedB: q2Done ? getSeedOfTeam(bracket, q2.winnerId) : null,
      status: 'locked',
      sets: [],
      winnerId: null,
      loserId: null,
      reason: null,
      dependencyLabel: 'Waiting for Q1 & Q2',
      updatedAt: now,
    };
  }

  return {
    ...bracket,
    matches: {
      ...bracket.matches,
      Q2: q2,
      F: f,
    },
  };
}

export function hasAnyPlayoffScores(bracket: PlayoffBracket | null | undefined): boolean {
  if (!bracket) return false;
  return (['Q1', 'E', 'Q2', 'F'] as PlayoffMatchKey[]).some((key) => {
    const m = bracket.matches[key];
    return (
      m.status === 'live' ||
      isFinishedStatus(m.status) ||
      m.sets.some((s) => s.a > 0 || s.b > 0)
    );
  });
}

export function startPlayoffMatch(
  bracket: PlayoffBracket,
  key: PlayoffMatchKey,
): PlayoffBracket {
  const m = bracket.matches[key];
  if (m.status === 'locked' || !m.teamAId || !m.teamBId) {
    throw new Error(`${m.label} is locked until prerequisite matches finish.`);
  }
  const sets = m.sets.length > 0 ? [{ a: m.sets[0].a, b: m.sets[0].b }] : [{ a: 0, b: 0 }];
  return recalculatePlayoffBracket({
    ...bracket,
    matches: {
      ...bracket.matches,
      [key]: {
        ...m,
        status: 'live',
        sets,
        winnerId: null,
        loserId: null,
        reason: null,
        updatedAt: new Date().toISOString(),
      },
    },
  });
}

export function updatePlayoffSets(
  bracket: PlayoffBracket,
  key: PlayoffMatchKey,
  sets: PlayoffSetScore[],
): PlayoffBracket {
  const m = bracket.matches[key];
  if (m.status === 'locked' || !m.teamAId || !m.teamBId) {
    throw new Error(`${m.label} is locked until prerequisite matches finish.`);
  }

  const single = sets[0] ?? { a: 0, b: 0 };
  if (!isValidPlayoffSetScore(single.a, single.b)) {
    throw new Error('Scores must be integers between 0 and 15 (winner must reach 15).');
  }

  const winnerSide = getPlayoffSetWinner(single.a, single.b);
  let status: PlayoffMatch['status'] = single.a > 0 || single.b > 0 ? 'live' : 'scheduled';
  let winnerId: string | null = null;
  let loserId: string | null = null;

  if (winnerSide === 'A') {
    status = 'completed';
    winnerId = m.teamAId;
    loserId = m.teamBId;
  } else if (winnerSide === 'B') {
    status = 'completed';
    winnerId = m.teamBId;
    loserId = m.teamAId;
  }

  return recalculatePlayoffBracket({
    ...bracket,
    matches: {
      ...bracket.matches,
      [key]: {
        ...m,
        sets: [single],
        status,
        winnerId,
        loserId,
        reason: null,
        updatedAt: new Date().toISOString(),
      },
    },
  });
}

export function scorePlayoffPoint(
  bracket: PlayoffBracket,
  key: PlayoffMatchKey,
  side: 'A' | 'B',
): PlayoffBracket {
  const m = bracket.matches[key];
  if (m.status === 'locked' || !m.teamAId || !m.teamBId) {
    throw new Error(`${m.label} is locked.`);
  }
  if (isFinishedStatus(m.status)) return bracket;

  const current = m.sets[0] ?? { a: 0, b: 0 };
  const nextA = side === 'A' ? Math.min(PLAYOFF_TARGET_POINTS, current.a + 1) : current.a;
  const nextB = side === 'B' ? Math.min(PLAYOFF_TARGET_POINTS, current.b + 1) : current.b;

  return updatePlayoffSets(bracket, key, [{ a: nextA, b: nextB }]);
}

export function recordPlayoffWalkover(
  bracket: PlayoffBracket,
  key: PlayoffMatchKey,
  winnerId: string,
  reason = 'Walkover / Withdrawal',
): PlayoffBracket {
  const m = bracket.matches[key];
  if (m.status === 'locked' || !m.teamAId || !m.teamBId) {
    throw new Error(`${m.label} is locked until prerequisite matches finish.`);
  }
  if (winnerId !== m.teamAId && winnerId !== m.teamBId) {
    throw new Error('Winner must be one of the two teams in this match.');
  }
  const loserId = winnerId === m.teamAId ? m.teamBId : m.teamAId;

  return recalculatePlayoffBracket({
    ...bracket,
    matches: {
      ...bracket.matches,
      [key]: {
        ...m,
        status: 'walkover',
        winnerId,
        loserId,
        reason,
        updatedAt: new Date().toISOString(),
      },
    },
  });
}

/**
 * If a playoff match is canceled and cannot be rescheduled,
 * the team with the higher original seed (lower seed number) automatically advances.
 */
export function cancelPlayoffMatch(
  bracket: PlayoffBracket,
  key: PlayoffMatchKey,
  reason = 'Canceled — Higher Seed Advances',
): PlayoffBracket {
  const m = bracket.matches[key];
  if (m.status === 'locked' || !m.teamAId || !m.teamBId) {
    throw new Error(`${m.label} is locked until prerequisite matches finish.`);
  }
  const seedA = m.seedA ?? getSeedOfTeam(bracket, m.teamAId) ?? 99;
  const seedB = m.seedB ?? getSeedOfTeam(bracket, m.teamBId) ?? 99;
  const winnerId = seedA <= seedB ? m.teamAId : m.teamBId;
  const loserId = winnerId === m.teamAId ? m.teamBId : m.teamAId;

  return recalculatePlayoffBracket({
    ...bracket,
    matches: {
      ...bracket.matches,
      [key]: {
        ...m,
        status: 'canceled',
        winnerId,
        loserId,
        reason,
        updatedAt: new Date().toISOString(),
      },
    },
  });
}

export function playoffMatchToMatch(pm: PlayoffMatch, orderOffset = 100): Match {
  const orderMap: Record<PlayoffMatchKey, number> = { Q1: 1, E: 2, Q2: 3, F: 4 };
  const score = getPlayoffGameScore(pm);
  const teamAId = pm.teamAId ?? '';
  const teamBId = pm.teamBId ?? '';
  const normalizedStatus: Match['status'] =
    pm.status === 'live'
      ? 'live'
      : isFinishedStatus(pm.status)
      ? 'completed'
      : 'scheduled';

  return {
    id: `playoff-${pm.key}`,
    stage: pm.key === 'F' ? 'final' : 'round2',
    matchOrder: orderOffset + orderMap[pm.key],
    court: 'Court 1',
    teamAId,
    teamBId,
    status: normalizedStatus,
    scoreA: score.a,
    scoreB: score.b,
    servingTeamId: pm.servingTeamId || teamAId,
    serverNumber: pm.serverNumber ?? 1,
    firstPointScored: Boolean(pm.firstPointScored),
    dropUsedA: Boolean(pm.dropUsedA),
    dropUsedB: Boolean(pm.dropUsedB),
    turnStartedAt14: Boolean(pm.turnStartedAt14),
    winnerId: pm.winnerId,
    earlyDecision: Boolean(pm.earlyDecision || pm.status === 'walkover'),
    earlyReason: pm.earlyReason ?? (pm.status === 'walkover' ? 'Walkover / Forfeit' : null),
    undoStack: pm.undoStack ?? [],
    updatedAt: pm.updatedAt,
  };
}

export function applyMatchToPlayoffBracket(
  bracket: PlayoffBracket,
  key: PlayoffMatchKey,
  m: Match,
): PlayoffBracket {
  const prev = bracket.matches[key];
  const loserId =
    m.status === 'completed' && m.winnerId && prev.teamAId && prev.teamBId
      ? m.winnerId === prev.teamAId
        ? prev.teamBId
        : prev.teamAId
      : null;

  const status: PlayoffMatch['status'] =
    m.status === 'completed'
      ? m.earlyDecision && m.earlyReason === 'Walkover / Forfeit'
        ? 'walkover'
        : 'completed'
      : m.status === 'live'
      ? 'live'
      : 'scheduled';

  const updated: PlayoffMatch = {
    ...prev,
    status,
    sets: m.scoreA > 0 || m.scoreB > 0 || m.status === 'live' || m.status === 'completed'
      ? [{ a: m.scoreA, b: m.scoreB }]
      : [],
    winnerId: m.status === 'completed' ? m.winnerId : null,
    loserId,
    reason: m.earlyDecision ? m.earlyReason : null,
    servingTeamId: m.servingTeamId,
    serverNumber: m.serverNumber,
    firstPointScored: m.firstPointScored,
    dropUsedA: m.dropUsedA,
    dropUsedB: m.dropUsedB,
    turnStartedAt14: m.turnStartedAt14,
    earlyDecision: m.earlyDecision,
    earlyReason: m.earlyReason,
    undoStack: m.undoStack,
    updatedAt: m.updatedAt,
  };

  return recalculatePlayoffBracket({
    ...bracket,
    matches: {
      ...bracket.matches,
      [key]: updated,
    },
  });
}

export interface PlayoffPlacements {
  championId: string | null;
  runnerUpId: string | null;
  thirdPlaceId: string | null;
  fourthPlaceId: string | null;
}

export function getPlayoffPlacements(
  bracket: PlayoffBracket | null | undefined,
): PlayoffPlacements {
  if (!bracket) {
    return { championId: null, runnerUpId: null, thirdPlaceId: null, fourthPlaceId: null };
  }
  const { E, Q2, F } = bracket.matches;
  return {
    championId: isFinishedStatus(F.status) ? F.winnerId : null,
    runnerUpId: isFinishedStatus(F.status) ? F.loserId : null,
    thirdPlaceId: isFinishedStatus(Q2.status) ? Q2.loserId : null,
    fourthPlaceId: isFinishedStatus(E.status) ? E.loserId : null,
  };
}
