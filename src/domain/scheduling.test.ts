import { describe, expect, it } from 'vitest';
import {
  computeStandings,
  createLotteryPairing,
  generateRound1Matches,
  generateRound2Matches,
  isAllFiveTiedOnPoints,
  normalizeTeams,
} from './scheduling';
import type { Match } from './types';

describe('scheduling & progression', () => {
  it('fills blank team and player names with defaults', () => {
    const teams = normalizeTeams([{ name: 'Shuttle Kings', players: ['Rafiq'] }, {}]);
    expect(teams).toHaveLength(5);
    expect(teams[0].name).toBe('Shuttle Kings');
    expect(teams[0].players).toEqual(['Rafiq']);
    expect(teams[1].name).toBe('Team 2');
    expect(teams[1].players).toEqual(['Player 2A']);
    expect(teams[4].name).toBe('Team 5');
  });

  it('generates 10 Round 1 matches with no back-to-back games', () => {
    const teams = normalizeTeams([]);
    const matches = generateRound1Matches(teams);
    expect(matches).toHaveLength(10);

    for (let i = 1; i < matches.length; i++) {
      const prev = new Set([matches[i - 1].teamAId, matches[i - 1].teamBId]);
      expect(prev.has(matches[i].teamAId)).toBe(false);
      expect(prev.has(matches[i].teamBId)).toBe(false);
    }
  });

  it('ranks standings by PTS, then PD, then PF, and detects all-5-tied', () => {
    const teams = normalizeTeams([]);
    const matches: Match[] = generateRound1Matches(teams).map((m) => ({
      ...m,
      status: 'completed' as const,
      scoreA: 15,
      scoreB: 10,
      winnerId: m.teamAId,
    }));

    const standings = computeStandings(teams, matches, 'round1', 2);
    expect(standings[0].pts).toBe(8);
    expect(isAllFiveTiedOnPoints(standings)).toBe(false);

    // Every team wins 2, loses 2 -> all 4 pts
    const tiedStandings = standings.map((r) => ({ ...r, pts: 4 }));
    expect(isAllFiveTiedOnPoints(tiedStandings)).toBe(true);
  });

  it('tiebreaker match overrides head-to-head and PD without adding to stats', () => {
    const teams = normalizeTeams([
      { name: 'A' },
      { name: 'B' },
      { name: 'C' },
      { name: 'D' },
      { name: 'E' },
    ]);
    const tbMatch: Match = {
      id: 'tb1',
      stage: 'tiebreaker',
      tiebreakerFor: 'round1',
      matchOrder: 11,
      court: 'Court 1',
      teamAId: 't1',
      teamBId: 't2',
      status: 'completed',
      scoreA: 12,
      scoreB: 15,
      servingTeamId: 't2',
      serverNumber: 1,
      firstPointScored: true,
      dropUsedA: false,
      dropUsedB: false,
      winnerId: 't2',
      earlyDecision: false,
      earlyReason: null,
      updatedAt: '',
    };

    const standings = computeStandings(teams, [tbMatch], 'round1', 2);
    const idx1 = standings.findIndex((r) => r.teamId === 't1');
    const idx2 = standings.findIndex((r) => r.teamId === 't2');
    expect(idx2).toBeLessThan(idx1);
    expect(standings[idx2].played).toBe(0);
    expect(standings[idx2].pts).toBe(0);
  });

  it('creates valid Digital Lottery pairing (2 play-in, 3 byes) and 4-team Round 2', () => {
    const teams = normalizeTeams([]);
    const pairing = createLotteryPairing(teams, () => 0.42);
    expect(pairing.byeTeamIds).toHaveLength(3);
    const unique = new Set([
      pairing.playInTeamAId,
      pairing.playInTeamBId,
      ...pairing.byeTeamIds,
    ]);
    expect(unique.size).toBe(5);

    const r2 = generateRound2Matches(['t1', 't2', 't3', 't4'], 12);
    expect(r2).toHaveLength(6);
  });
});
