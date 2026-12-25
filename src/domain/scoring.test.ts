import { describe, expect, it } from 'vitest';
import {
  declareEarlyWinner,
  isOneServeRuleActive,
  scorePoint,
  setDirectFinalScore,
  sideOut,
  startMatch,
  undoLastAction,
} from './scoring';
import type { Match } from './types';

function makeMatch(overrides: Partial<Match> = {}): Match {
  return {
    id: 'm1',
    stage: 'round1',
    matchOrder: 1,
    court: 'Court 1',
    teamAId: 't1',
    teamBId: 't2',
    status: 'scheduled',
    scoreA: 0,
    scoreB: 0,
    servingTeamId: 't1',
    serverNumber: 1,
    firstPointScored: false,
    dropUsedA: false,
    dropUsedB: false,
    winnerId: null,
    earlyDecision: false,
    earlyReason: null,
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

describe('scoring engine', () => {
  it('opening phase gives only one serve per turn and keeps serverNumber at 1', () => {
    let m = startMatch(makeMatch(), 't1');
    expect(isOneServeRuleActive(m)).toBe(false);

    m = sideOut(m);
    expect(m.servingTeamId).toBe('t2');
    expect(m.serverNumber).toBe(1);
    expect(m.firstPointScored).toBe(false);
    expect(m.scoreA).toBe(0);
    expect(m.scoreB).toBe(0);

    m = sideOut(m);
    expect(m.servingTeamId).toBe('t1');
    expect(m.serverNumber).toBe(1);
  });

  it('first point enables normal two-serve phase (S1 -> S2 -> side-out)', () => {
    let m = startMatch(makeMatch(), 't1');
    m = scorePoint(m);
    expect(m.scoreA).toBe(1);
    expect(m.firstPointScored).toBe(true);
    expect(isOneServeRuleActive(m)).toBe(false);

    m = sideOut(m);
    expect(m.servingTeamId).toBe('t1');
    expect(m.serverNumber).toBe(2);

    m = sideOut(m);
    expect(m.servingTeamId).toBe('t2');
    expect(m.serverNumber).toBe(1);
  });

  it('drops opponent from 14 to 13 when serving team scores, only once per team per match', () => {
    let m = makeMatch({
      status: 'live',
      scoreA: 10,
      scoreB: 14,
      servingTeamId: 't1',
      serverNumber: 1,
      firstPointScored: true,
      dropUsedB: false,
    });

    m = scorePoint(m);
    expect(m.scoreA).toBe(11);
    expect(m.scoreB).toBe(13);
    expect(m.dropUsedB).toBe(true);

    // Team B gets back to 14; scoring again as Team A must NOT drop B a second time
    m = { ...m, scoreB: 14 };
    m = scorePoint(m);
    expect(m.scoreA).toBe(12);
    expect(m.scoreB).toBe(14);
    expect(m.dropUsedB).toBe(true);
  });

  it('team at 13 (S1) scores to 14, loses rally -> keeps S2 (turnStartedAt14 stays false)', () => {
    let m = makeMatch({
      status: 'live',
      scoreA: 13,
      scoreB: 12,
      servingTeamId: 't1',
      serverNumber: 1,
      firstPointScored: true,
      turnStartedAt14: false,
    });

    m = scorePoint(m);
    expect(m.scoreA).toBe(14);
    expect(m.turnStartedAt14).toBe(false);
    expect(isOneServeRuleActive(m)).toBe(false);

    m = sideOut(m);
    expect(m.servingTeamId).toBe('t1');
    expect(m.serverNumber).toBe(2);
    expect(m.turnStartedAt14).toBe(false);
  });

  it('side-out back to a team already at 14 sets turnStartedAt14=true and caps turn at 1 serve', () => {
    let m = makeMatch({
      status: 'live',
      scoreA: 14,
      scoreB: 12,
      servingTeamId: 't1',
      serverNumber: 2,
      firstPointScored: true,
      turnStartedAt14: false,
    });

    // Team A loses serve while at 14 -> Team B serves (B is at 12, so turnStartedAt14=false)
    m = sideOut(m);
    expect(m.servingTeamId).toBe('t2');
    expect(m.serverNumber).toBe(1);
    expect(m.turnStartedAt14).toBe(false);

    // Team B loses both serves -> side-out back to Team A (still at 14!)
    m = sideOut(m);
    expect(m.servingTeamId).toBe('t2');
    expect(m.serverNumber).toBe(2);

    m = sideOut(m);
    expect(m.servingTeamId).toBe('t1');
    expect(m.serverNumber).toBe(1);
    expect(m.turnStartedAt14).toBe(true);
    expect(isOneServeRuleActive(m)).toBe(true);

    // 1 lost rally immediately sides out to Team B with NO S2
    m = sideOut(m);
    expect(m.servingTeamId).toBe('t2');
    expect(m.serverNumber).toBe(1);
    expect(m.turnStartedAt14).toBe(false);
  });

  it('wins at 15 and completes the match', () => {
    let m = makeMatch({
      status: 'live',
      scoreA: 14,
      scoreB: 11,
      servingTeamId: 't1',
      serverNumber: 1,
      firstPointScored: true,
    });

    m = scorePoint(m);
    expect(m.scoreA).toBe(15);
    expect(m.status).toBe('completed');
    expect(m.winnerId).toBe('t1');

    // Further scoring does nothing on a completed match
    const after = scorePoint(m);
    expect(after.scoreA).toBe(15);
  });

  it('undo restores the previous snapshot', () => {
    let m = startMatch(makeMatch(), 't1');
    m = scorePoint(m); // 1-0
    m = sideOut(m); // t1 S2
    m = undoLastAction(m);
    expect(m.servingTeamId).toBe('t1');
    expect(m.serverNumber).toBe(1);
    expect(m.scoreA).toBe(1);

    m = undoLastAction(m);
    expect(m.scoreA).toBe(0);
    expect(m.firstPointScored).toBe(false);
  });

  it('supports direct final score with validation', () => {
    const m = setDirectFinalScore(makeMatch(), 15, 11);
    expect(m.status).toBe('completed');
    expect(m.winnerId).toBe('t1');
    expect(m.scoreA).toBe(15);
    expect(m.scoreB).toBe(11);

    expect(() => setDirectFinalScore(makeMatch(), 14, 12)).toThrow();
    expect(() => setDirectFinalScore(makeMatch(), 15, 15)).toThrow();
  });

  it('supports declaring an early winner with reason while keeping current score', () => {
    const m = declareEarlyWinner(
      makeMatch({ status: 'live', scoreA: 7, scoreB: 4 }),
      't2',
      'Injury / Retired',
    );
    expect(m.status).toBe('completed');
    expect(m.winnerId).toBe('t2');
    expect(m.scoreA).toBe(7);
    expect(m.scoreB).toBe(4);
    expect(m.earlyDecision).toBe(true);
    expect(m.earlyReason).toBe('Injury / Retired');
  });
});
