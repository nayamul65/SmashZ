import { getPlayoffGameScore, normalizePlayoffBracket } from '../domain/playoff';
import { isOneServeRuleActive } from '../domain/scoring';
import { getTeamStatus, stageLabel } from '../domain/scheduling';
import type {
  Match,
  PlayoffMatchKey,
  StandingsRow,
  Team,
  TeamStatus,
  TournamentState,
} from '../domain/types';
import type { MockMatch, MockTeam } from '../styleguide/mockData';

export function teamNameById(teams: Team[], id: string): string {
  return teams.find((t) => t.id === id)?.name ?? id;
}

export function toViewMatch(match: Match, teams: Team[]): MockMatch {
  return {
    id: match.id,
    matchOrder: match.matchOrder,
    stageLabel: stageLabel(match.stage, match.matchOrder),
    court: match.court,
    teamAId: match.teamAId,
    teamAName: teamNameById(teams, match.teamAId),
    teamBId: match.teamBId,
    teamBName: teamNameById(teams, match.teamBId),
    scoreA: match.scoreA,
    scoreB: match.scoreB,
    status: match.status,
    servingTeamId: match.servingTeamId,
    serverNumber: match.serverNumber,
    oneServeRule: match.status === 'live' ? isOneServeRuleActive(match) : false,
    winnerId: match.winnerId ?? undefined,
    earlyReason: match.earlyReason ?? undefined,
  };
}

export function toViewStandings(rows: StandingsRow[], state: TournamentState): MockTeam[] {
  return rows.map((row) => {
    const team = state.teams.find((t) => t.id === row.teamId);
    const history = state.matches
      .filter(
        (m) =>
          m.status === 'completed' &&
          (m.teamAId === row.teamId || m.teamBId === row.teamId),
      )
      .map((m) => {
        const isA = m.teamAId === row.teamId;
        const opponentId = isA ? m.teamBId : m.teamAId;
        return {
          id: m.id,
          opponentId,
          opponentName: teamNameById(state.teams, opponentId),
          scoreFor: isA ? m.scoreA : m.scoreB,
          scoreAgainst: isA ? m.scoreB : m.scoreA,
          result: (m.winnerId === row.teamId ? 'W' : 'L') as 'W' | 'L',
          stage: stageLabel(m.stage, m.matchOrder).split(' • ')[0],
          earlyReason: m.earlyReason ?? undefined,
        };
      });

    return {
      id: row.teamId,
      name: row.teamName,
      players: team?.players ?? [],
      status: team ? getTeamStatus(team, state) : 'Round 1',
      played: row.played,
      wins: row.wins,
      losses: row.losses,
      pf: row.pf,
      pa: row.pa,
      pd: row.pd,
      pts: row.pts,
      history,
    };
  });
}

export function toDrawerTeam(teamId: string, state: TournamentState): MockTeam | null {
  const team = state.teams.find((t) => t.id === teamId);
  if (!team) return null;

  const r1Completed = state.matches.filter(
    (m) =>
      m.status === 'completed' &&
      m.stage !== 'tiebreaker' &&
      (m.teamAId === teamId || m.teamBId === teamId),
  );

  const normalizedBracket = state.playoffBracket
    ? normalizePlayoffBracket(state.playoffBracket)
    : null;
  const playoffKeys: PlayoffMatchKey[] = ['Q1', 'E', 'Q2', 'F'];
  const playoffCompleted = normalizedBracket
    ? playoffKeys
        .map((k) => normalizedBracket.matches[k])
        .filter(
          (pm) =>
            (pm.status === 'completed' ||
              pm.status === 'walkover' ||
              pm.status === 'canceled') &&
            (pm.teamAId === teamId || pm.teamBId === teamId),
        )
    : [];

  let wins = 0;
  let losses = 0;
  let pf = 0;
  let pa = 0;

  for (const m of r1Completed) {
    const isA = m.teamAId === teamId;
    pf += isA ? m.scoreA : m.scoreB;
    pa += isA ? m.scoreB : m.scoreA;
    if (m.winnerId === teamId) wins += 1;
    else losses += 1;
  }

  for (const pm of playoffCompleted) {
    const isA = pm.teamAId === teamId;
    const score = getPlayoffGameScore(pm);
    pf += isA ? score.a : score.b;
    pa += isA ? score.b : score.a;
    if (pm.winnerId === teamId) wins += 1;
    else losses += 1;
  }

  const r1History = state.matches
    .filter(
      (m) =>
        m.status === 'completed' &&
        (m.teamAId === teamId || m.teamBId === teamId),
    )
    .map((m) => {
      const isA = m.teamAId === teamId;
      const opponentId = isA ? m.teamBId : m.teamAId;
      return {
        id: m.id,
        opponentId,
        opponentName: teamNameById(state.teams, opponentId),
        scoreFor: isA ? m.scoreA : m.scoreB,
        scoreAgainst: isA ? m.scoreB : m.scoreA,
        result: (m.winnerId === teamId ? 'W' : 'L') as 'W' | 'L',
        stage: stageLabel(m.stage, m.matchOrder).split(' • ')[0],
        earlyReason: m.earlyReason ?? undefined,
      };
    });

  const playoffHistory = playoffCompleted.map((pm) => {
    const isA = pm.teamAId === teamId;
    const opponentId = (isA ? pm.teamBId : pm.teamAId) ?? '';
    const score = getPlayoffGameScore(pm);
    return {
      id: `playoff-${pm.key}`,
      opponentId,
      opponentName: opponentId ? teamNameById(state.teams, opponentId) : 'TBD',
      scoreFor: isA ? score.a : score.b,
      scoreAgainst: isA ? score.b : score.a,
      result: (pm.winnerId === teamId ? 'W' : 'L') as 'W' | 'L',
      stage: pm.label,
      earlyReason: pm.reason ?? undefined,
    };
  });

  // Determine accurate badge across all stages
  let status: TeamStatus = getTeamStatus(team, state);
  if (normalizedBracket) {
    const f = normalizedBracket.matches.F;
    if (
      (f.status === 'completed' || f.status === 'walkover' || f.status === 'canceled') &&
      f.winnerId === teamId
    ) {
      status = 'Champion';
    } else if (f.teamAId === teamId || f.teamBId === teamId) {
      status = 'Finalist';
    } else if (normalizedBracket.seeds.includes(teamId)) {
      const e = normalizedBracket.matches.E;
      const q2 = normalizedBracket.matches.Q2;
      const eliminated =
        (e.loserId === teamId &&
          (e.status === 'completed' || e.status === 'walkover' || e.status === 'canceled')) ||
        (q2.loserId === teamId &&
          (q2.status === 'completed' || q2.status === 'walkover' || q2.status === 'canceled'));
      status = eliminated ? 'Eliminated' : 'Round 2';
    }
  }

  return {
    id: team.id,
    name: team.name,
    players: team.players,
    status,
    played: r1Completed.length + playoffCompleted.length,
    wins,
    losses,
    pf,
    pa,
    pd: pf - pa,
    pts: wins * state.config.pointsPerWin,
    history: [...r1History, ...playoffHistory],
  };
}
