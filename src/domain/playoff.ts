import type {
  Match,
  PlayoffBracket,
  PlayoffMatch,
  PlayoffMatchKey,
  PlayoffSetScore,
  Team,
} from './types';

export const PLAYOFF_TARGET_POINTS = 21;
export const PLAYOFF_CAP_POINTS = 30;

/**
 * Determine winner of a single rally-scoring badminton set to 21,
 * win by 2, hard cap at 30. Cannot end in a tie.
 */
export function getPlayoffSetWinner(a: number, b: number): 'A' | 'B' | null {
  if (!Number.isInteger(a) || !Number.isInteger(b)) return null;
  if (a < 0 || b < 0 || a > PLAYOFF_CAP_POINTS || b > PLAYOFF_CAP_POINTS) return null;
  if (a === b) return null;

  if (a === PLAYOFF_CAP_POINTS && b < PLAYOFF_CAP_POINTS) return 'A';
  if (b === PLAYOFF_CAP_POINTS && a < PLAYOFF_CAP_POINTS) return 'B';

  if (a >= PLAYOFF_TARGET_POINTS && a - b >= 2) return 'A';
  if (b >= PLAYOFF_TARGET_POINTS && b - a >= 2) return 'B';

  return null;
}

/**
 * Validate whether a set score represents a legal in-progress or completed
 * rally-scoring set to 21 (cap 30).
 */
export function isValidPlayoffSetScore(a: number, b: number): boolean {
  if (!Number.isInteger(a) || !Number.isInteger(b)) return false;
  if (a < 0 || b < 0 || a > PLAYOFF_CAP_POINTS || b > PLAYOFF_CAP_POINTS) return false;
  if (a === PLAYOFF_CAP_POINTS && b === PLAYOFF_CAP_POINTS) return false;

  const high = Math.max(a, b);
  const low = Math.min(a, b);
  // Above 21, scores cannot exceed the winning margin of 2 (unless capped at 30-28/30-29)
  if (high > PLAYOFF_TARGET_POINTS && high - low > 2) return false;
  return true;
}

export function getSetsWon(sets: PlayoffSetScore[]): { a: number; b: number } {
  let a = 0;
  let b = 0;
  for (const s of sets) {
    const w = getPlayoffSetWinner(s.a, s.b);
    if (w === 'A') a += 1;
    else if (w === 'B') b += 1;
  }
  return { a, b };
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
  const sets = m.sets.length > 0 ? m.sets : [{ a: 0, b: 0 }];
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

  for (const s of sets) {
    if (!isValidPlayoffSetScore(s.a, s.b)) {
      throw new Error('Set scores must be 0–30, rally scoring to 21 (win by 2, hard cap 30).');
    }
  }

  const wins = getSetsWon(sets);
  let status: PlayoffMatch['status'] = sets.some((s) => s.a > 0 || s.b > 0) ? 'live' : 'scheduled';
  let winnerId: string | null = null;
  let loserId: string | null = null;

  if (wins.a >= 2) {
    status = 'completed';
    winnerId = m.teamAId;
    loserId = m.teamBId;
  } else if (wins.b >= 2) {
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
        sets,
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

  const sets = m.sets.length > 0 ? m.sets.map((s) => ({ ...s })) : [{ a: 0, b: 0 }];
  let activeIdx = sets.findIndex((s) => getPlayoffSetWinner(s.a, s.b) === null);
  if (activeIdx === -1) {
    const wins = getSetsWon(sets);
    if (wins.a >= 2 || wins.b >= 2 || sets.length >= 3) return bracket;
    sets.push({ a: 0, b: 0 });
    activeIdx = sets.length - 1;
  }

  const current = sets[activeIdx];
  const nextA = side === 'A' ? Math.min(PLAYOFF_CAP_POINTS, current.a + 1) : current.a;
  const nextB = side === 'B' ? Math.min(PLAYOFF_CAP_POINTS, current.b + 1) : current.b;
  sets[activeIdx] = { a: nextA, b: nextB };

  // If this set just ended and match isn't over yet, auto-open next set
  if (getPlayoffSetWinner(nextA, nextB) !== null) {
    const wins = getSetsWon(sets);
    if (wins.a < 2 && wins.b < 2 && sets.length < 3) {
      sets.push({ a: 0, b: 0 });
    }
  }

  return updatePlayoffSets(bracket, key, sets);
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
