import { describe, expect, it } from 'vitest';
import {
  cancelPlayoffMatch,
  computePlayoffSeeds,
  createPlayoffBracket,
  getPlayoffGameScore,
  getPlayoffPlacements,
  getPlayoffSetWinner,
  isValidPlayoffSetScore,
  normalizePlayoffBracket,
  recordPlayoffWalkover,
  scorePlayoffPoint,
  updatePlayoffSets,
} from './playoff';
import { generateRound1Matches, normalizeTeams } from './scheduling';
import type { Match } from './types';

describe('Page Playoff bracket (4-team single game to 15)', () => {
  it('validates single-game scoring to 15 (no deuce, no tie at 15)', () => {
    expect(getPlayoffSetWinner(15, 10)).toBe('A');
    expect(getPlayoffSetWinner(10, 15)).toBe('B');
    expect(getPlayoffSetWinner(15, 8)).toBe('A');
    expect(getPlayoffSetWinner(14, 14)).toBeNull();
    expect(getPlayoffSetWinner(15, 15)).toBeNull();
    expect(isValidPlayoffSetScore(15, 14)).toBe(true);
    expect(isValidPlayoffSetScore(15, 15)).toBe(false);
    expect(isValidPlayoffSetScore(21, 19)).toBe(false);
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
    b = updatePlayoffSets(b, 'Q1', [{ a: 10, b: 15 }]);
    expect(b.matches.Q1.status).toBe('completed');
    expect(b.matches.Q1.winnerId).toBe('t2');
    expect(b.matches.Q1.loserId).toBe('t1');
    expect(b.matches.Q2.status).toBe('locked');
    expect(b.matches.F.status).toBe('locked');

    // Finish E -> Q2 unlocks with Loser(Q1)=t1 vs Winner(E)=t3
    b = updatePlayoffSets(b, 'E', [{ a: 15, b: 12 }]);
    expect(b.matches.E.winnerId).toBe('t3');
    expect(b.matches.E.loserId).toBe('t4');
    expect(b.matches.Q2.status).toBe('scheduled');
    expect(b.matches.Q2.teamAId).toBe('t1');
    expect(b.matches.Q2.teamBId).toBe('t3');
    expect(b.matches.F.status).toBe('locked');

    // Finish Q2 -> Final unlocks with Winner(Q1)=t2 vs Winner(Q2)=t1
    b = updatePlayoffSets(b, 'Q2', [{ a: 15, b: 8 }]);
    expect(b.matches.F.status).toBe('scheduled');
    expect(b.matches.F.teamAId).toBe('t2');
    expect(b.matches.F.teamBId).toBe('t1');

    // Finish Final -> placements assigned
    b = updatePlayoffSets(b, 'F', [{ a: 15, b: 11 }]);
    const placements = getPlayoffPlacements(b);
    expect(placements).toEqual({
      championId: 't2',
      runnerUpId: 't1',
      thirdPlaceId: 't3',
      fourthPlaceId: 't4',
    });
  });

  it('normalizes legacy Best-of-3 / false-walkover scores into clean Final scores', () => {
    const raw = createPlayoffBracket(['t3', 't4', 't2', 't5'], 'auto');
    raw.matches.Q1 = {
      ...raw.matches.Q1,
      sets: [{ a: 10, b: 15 }],
      status: 'walkover',
      reason: 'Walkover / Withdrawal',
      winnerId: 't4',
      loserId: 't3',
    };
    raw.matches.E = {
      ...raw.matches.E,
      sets: [{ a: 10, b: 15 }],
      status: 'walkover',
      reason: 'Walkover / Withdrawal',
      winnerId: 't5',
      loserId: 't2',
    };
    raw.matches.Q2 = {
      ...raw.matches.Q2,
      teamAId: 't3',
      teamBId: 't5',
      seedA: 1,
      seedB: 4,
      sets: [
        { a: 15, b: 8 },
        { a: 15, b: 8 },
        { a: 15, b: 8 },
      ],
      status: 'walkover',
      reason: 'Walkover / Withdrawal',
      winnerId: 't3',
      loserId: 't5',
    };

    const normalized = normalizePlayoffBracket(raw);
    expect(normalized.matches.Q1.status).toBe('completed');
    expect(normalized.matches.Q1.reason).toBeNull();
    expect(getPlayoffGameScore(normalized.matches.Q1)).toEqual({ a: 10, b: 15 });

    expect(normalized.matches.E.status).toBe('completed');
    expect(normalized.matches.E.reason).toBeNull();
    expect(getPlayoffGameScore(normalized.matches.E)).toEqual({ a: 10, b: 15 });

    expect(normalized.matches.Q2.status).toBe('completed');
    expect(normalized.matches.Q2.sets).toHaveLength(1);
    expect(normalized.matches.Q2.reason).toBeNull();
    expect(getPlayoffGameScore(normalized.matches.Q2)).toEqual({ a: 15, b: 8 });

    expect(normalized.matches.F.status).toBe('scheduled');
    expect(normalized.matches.F.teamAId).toBe('t4');
    expect(normalized.matches.F.teamBId).toBe('t3');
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

  it('scores point-by-point single game to 15 and completes match automatically', () => {
    let b = createPlayoffBracket(['t1', 't2', 't3', 't4'], 'auto');
    for (let i = 0; i < 14; i++) b = scorePlayoffPoint(b, 'Q1', 'A');
    expect(b.matches.Q1.status).toBe('live');
    expect(getPlayoffGameScore(b.matches.Q1)).toEqual({ a: 14, b: 0 });

    b = scorePlayoffPoint(b, 'Q1', 'A');
    expect(b.matches.Q1.status).toBe('completed');
    expect(b.matches.Q1.winnerId).toBe('t1');
  });
});
