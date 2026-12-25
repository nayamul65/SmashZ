import { describe, expect, it } from 'vitest';
import {
  cancelPlayoffMatch,
  computePlayoffSeeds,
  createPlayoffBracket,
  getPlayoffPlacements,
  getPlayoffSetWinner,
  isValidPlayoffSetScore,
  recordPlayoffWalkover,
  scorePlayoffPoint,
  updatePlayoffSets,
} from './playoff';
import { generateRound1Matches, normalizeTeams } from './scheduling';
import type { Match } from './types';

describe('Page Playoff bracket (4-team IPL-style)', () => {
  it('validates rally scoring to 21, win by 2, hard cap at 30', () => {
    expect(getPlayoffSetWinner(21, 19)).toBe('A');
    expect(getPlayoffSetWinner(20, 20)).toBeNull();
    expect(getPlayoffSetWinner(21, 20)).toBeNull();
    expect(getPlayoffSetWinner(22, 20)).toBe('A');
    expect(getPlayoffSetWinner(29, 30)).toBe('B');
    expect(getPlayoffSetWinner(30, 30)).toBeNull();
    expect(isValidPlayoffSetScore(30, 29)).toBe(true);
    expect(isValidPlayoffSetScore(30, 30)).toBe(false);
    expect(isValidPlayoffSetScore(25, 20)).toBe(false);
  });

  it('auto-seeds top 4 by wins/points, head-to-head, game diff, point diff', () => {
    const teams = normalizeTeams([
      { name: 'T1' },
      { name: 'T2' },
      { name: 'T3' },
      { name: 'T4' },
      { name: 'T5' },
    ]);
    const matches: Match[] = generateRound1Matches(teams).map((m) => ({
      ...m,
      status: 'completed' as const,
      scoreA: 15,
      scoreB: 10,
      winnerId: m.teamAId,
    }));

    const seeds = computePlayoffSeeds(teams, matches, 2);
    expect(seeds).toHaveLength(4);
    expect(seeds[0]).toBe('t1'); // 4 wins
  });

  it('locks Q2 until both Q1 & E finish, and locks Final until both Q1 & Q2 finish', () => {
    let b = createPlayoffBracket(['t1', 't2', 't3', 't4'], 'auto');
    expect(b.matches.Q1.status).toBe('scheduled');
    expect(b.matches.E.status).toBe('scheduled');
    expect(b.matches.Q2.status).toBe('locked');
    expect(b.matches.Q2.dependencyLabel).toBe('Waiting for Q1 & E');
    expect(b.matches.F.status).toBe('locked');
    expect(b.matches.F.dependencyLabel).toBe('Waiting for Q1 & Q2');

    // Finish only Q1 -> Q2 and F must remain locked
    b = updatePlayoffSets(b, 'Q1', [
      { a: 21, b: 18 },
      { a: 21, b: 15 },
    ]);
    expect(b.matches.Q1.winnerId).toBe('t1');
    expect(b.matches.Q1.loserId).toBe('t2');
    expect(b.matches.Q2.status).toBe('locked');
    expect(b.matches.F.status).toBe('locked');

    // Finish E -> Q2 unlocks with Loser(Q1)=t2 vs Winner(E)=t3
    b = updatePlayoffSets(b, 'E', [
      { a: 21, b: 17 },
      { a: 18, b: 21 },
      { a: 21, b: 19 },
    ]);
    expect(b.matches.E.winnerId).toBe('t3');
    expect(b.matches.E.loserId).toBe('t4');
    expect(b.matches.Q2.status).toBe('scheduled');
    expect(b.matches.Q2.teamAId).toBe('t2');
    expect(b.matches.Q2.teamBId).toBe('t3');
    expect(b.matches.F.status).toBe('locked');

    // Finish Q2 -> Final unlocks with Winner(Q1)=t1 vs Winner(Q2)=t2
    b = updatePlayoffSets(b, 'Q2', [
      { a: 21, b: 14 },
      { a: 21, b: 16 },
    ]);
    expect(b.matches.F.status).toBe('scheduled');
    expect(b.matches.F.teamAId).toBe('t1');
    expect(b.matches.F.teamBId).toBe('t2');

    // Finish Final -> placements assigned
    b = updatePlayoffSets(b, 'F', [
      { a: 19, b: 21 },
      { a: 21, b: 19 },
      { a: 30, b: 29 },
    ]);
    const placements = getPlayoffPlacements(b);
    expect(placements).toEqual({
      championId: 't1',
      runnerUpId: 't2',
      thirdPlaceId: 't3',
      fourthPlaceId: 't4',
    });
  });

  it('supports walkover advancement and canceled-match higher seed advancement', () => {
    let b = createPlayoffBracket(['t1', 't2', 't3', 't4'], 'manual');

    // Cancel Q1 -> Seed 1 (t1) automatically advances over Seed 2 (t2)
    b = cancelPlayoffMatch(b, 'Q1');
    expect(b.matches.Q1.status).toBe('canceled');
    expect(b.matches.Q1.winnerId).toBe('t1');
    expect(b.matches.Q1.loserId).toBe('t2');

    // Walkover in Eliminator -> t4 advances over t3
    b = recordPlayoffWalkover(b, 'E', 't4');
    expect(b.matches.E.status).toBe('walkover');
    expect(b.matches.E.winnerId).toBe('t4');
    expect(b.matches.Q2.status).toBe('scheduled');
    expect(b.matches.Q2.teamAId).toBe('t2');
    expect(b.matches.Q2.teamBId).toBe('t4');

    // Cancel Q2 -> Seed 2 (t2) automatically advances over Seed 4 (t4)
    b = cancelPlayoffMatch(b, 'Q2');
    expect(b.matches.Q2.winnerId).toBe('t2');
    expect(b.matches.F.status).toBe('scheduled');
  });

  it('scores point-by-point best-of-3 to 21 and completes match automatically', () => {
    let b = createPlayoffBracket(['t1', 't2', 't3', 't4'], 'auto');
    for (let i = 0; i < 21; i++) b = scorePlayoffPoint(b, 'Q1', 'A');
    expect(b.matches.Q1.status).toBe('live');
    expect(b.matches.Q1.sets).toHaveLength(2);

    for (let i = 0; i < 21; i++) b = scorePlayoffPoint(b, 'Q1', 'A');
    expect(b.matches.Q1.status).toBe('completed');
    expect(b.matches.Q1.winnerId).toBe('t1');
  });
});
