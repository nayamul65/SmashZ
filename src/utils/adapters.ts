import { isOneServeRuleActive } from '../domain/scoring';
import { getTeamStatus, stageLabel } from '../domain/scheduling';
import type { Match, StandingsRow, Team, TournamentState } from '../domain/types';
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

  const completed = state.matches.filter(
    (m) =>
      m.status === 'completed' &&
      m.stage !== 'tiebreaker' &&
      (m.teamAId === teamId || m.teamBId === teamId),
  );

  let wins = 0;
  let losses = 0;
  let pf = 0;
  let pa = 0;
  for (const m of completed) {
    const isA = m.teamAId === teamId;
    pf += isA ? m.scoreA : m.scoreB;
    pa += isA ? m.scoreB : m.scoreA;
    if (m.winnerId === teamId) wins += 1;
    else losses += 1;
  }

  const history = state.matches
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

  return {
    id: team.id,
    name: team.name,
    players: team.players,
    status: getTeamStatus(team, state),
    played: completed.length,
    wins,
    losses,
    pf,
    pa,
    pd: pf - pa,
    pts: wins * state.config.pointsPerWin,
    history,
  };
}
