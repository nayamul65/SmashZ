import type { EarlyReason, Match, MatchSnapshot } from './types';

export const DEFAULT_TARGET_POINTS = 15;

export function takeSnapshot(match: Match): MatchSnapshot {
  return {
    scoreA: match.scoreA,
    scoreB: match.scoreB,
    servingTeamId: match.servingTeamId,
    serverNumber: match.serverNumber,
    firstPointScored: match.firstPointScored,
    dropUsedA: match.dropUsedA,
    dropUsedB: match.dropUsedB,
    turnStartedAt14: Boolean(match.turnStartedAt14),
    status: match.status,
    winnerId: match.winnerId,
    earlyDecision: match.earlyDecision,
    earlyReason: match.earlyReason,
  };
}

/**
 * The amber 1-Serve Rule (14 pts) badge is shown ONLY when the current
 * service turn began via side-out while the serving team was already at 14.
 */
export function isOneServeRuleActive(match: Match): boolean {
  return Boolean(match.turnStartedAt14);
}

export function startMatch(match: Match, firstServingTeamId: string): Match {
  if (firstServingTeamId !== match.teamAId && firstServingTeamId !== match.teamBId) {
    throw new Error('Serving team must be one of the two teams in the match.');
  }
  return {
    ...match,
    status: 'live',
    scoreA: 0,
    scoreB: 0,
    servingTeamId: firstServingTeamId,
    serverNumber: 1,
    firstPointScored: false,
    dropUsedA: false,
    dropUsedB: false,
    turnStartedAt14: false,
    winnerId: null,
    earlyDecision: false,
    earlyReason: null,
    undoStack: [],
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Serving team wins the rally:
 * - +1 point, same server continues, firstPointScored = true.
 * - If opponent is at 14 and their dropUsed is false, opponent drops to 13 and dropUsed = true.
 * - At targetPoints (15), status = completed and serving team wins.
 */
export function scorePoint(match: Match, targetPoints = DEFAULT_TARGET_POINTS): Match {
  if (match.status !== 'live') return match;

  const undoStack = [...(match.undoStack ?? []), takeSnapshot(match)];
  const servingIsA = match.servingTeamId === match.teamAId;

  let scoreA = match.scoreA;
  let scoreB = match.scoreB;
  let dropUsedA = match.dropUsedA;
  let dropUsedB = match.dropUsedB;

  if (servingIsA) {
    scoreA = Math.min(targetPoints, scoreA + 1);
    if (scoreB === 14 && !dropUsedB) {
      scoreB = 13;
      dropUsedB = true;
    }
  } else {
    scoreB = Math.min(targetPoints, scoreB + 1);
    if (scoreA === 14 && !dropUsedA) {
      scoreA = 13;
      dropUsedA = true;
    }
  }

  const isWin = servingIsA ? scoreA >= targetPoints : scoreB >= targetPoints;

  return {
    ...match,
    scoreA,
    scoreB,
    dropUsedA,
    dropUsedB,
    firstPointScored: true,
    status: isWin ? 'completed' : 'live',
    winnerId: isWin ? match.servingTeamId : null,
    undoStack,
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Receiving team wins the rally (no point scored):
 * - Opening phase (firstPointScored = false): one serve per turn -> immediate side-out, serverNumber stays 1.
 * - If turnStartedAt14 === true -> immediate side-out to opponent (serverNumber = 1, turnStartedAt14 = opponent.score === 14).
 * - Else if serverNumber === 1 -> switch to serverNumber = 2 (same team keeps their 2nd serve).
 * - Else (serverNumber === 2) -> side-out to opponent (serverNumber = 1, turnStartedAt14 = opponent.score === 14).
 */
export function sideOut(match: Match): Match {
  if (match.status !== 'live') return match;

  const undoStack = [...(match.undoStack ?? []), takeSnapshot(match)];
  const servingIsA = match.servingTeamId === match.teamAId;
  const opponentTeamId = servingIsA ? match.teamBId : match.teamAId;
  const opponentScore = servingIsA ? match.scoreB : match.scoreA;
  const startedAt14 = Boolean(match.turnStartedAt14);

  let nextServingTeamId = match.servingTeamId;
  let nextServerNumber: 1 | 2 = match.serverNumber;
  let nextTurnStartedAt14 = startedAt14;

  if (!match.firstPointScored || startedAt14 || match.serverNumber === 2) {
    nextServingTeamId = opponentTeamId;
    nextServerNumber = 1;
    nextTurnStartedAt14 = opponentScore === 14;
  } else {
    nextServerNumber = 2;
  }

  return {
    ...match,
    servingTeamId: nextServingTeamId,
    serverNumber: nextServerNumber,
    turnStartedAt14: nextTurnStartedAt14,
    undoStack,
    updatedAt: new Date().toISOString(),
  };
}

export function undoLastAction(match: Match): Match {
  const stack = match.undoStack ?? [];
  if (stack.length === 0) return match;

  const prev = stack[stack.length - 1];
  return {
    ...match,
    ...prev,
    undoStack: stack.slice(0, -1),
    updatedAt: new Date().toISOString(),
  };
}

export function setDirectFinalScore(
  match: Match,
  scoreA: number,
  scoreB: number,
  targetPoints = DEFAULT_TARGET_POINTS,
): Match {
  const aValid = Number.isInteger(scoreA) && scoreA >= 0 && scoreA <= targetPoints;
  const bValid = Number.isInteger(scoreB) && scoreB >= 0 && scoreB <= targetPoints;
  if (!aValid || !bValid) {
    throw new Error(`Scores must be integers between 0 and ${targetPoints}.`);
  }
  const hasWinner =
    (scoreA === targetPoints && scoreB < targetPoints) ||
    (scoreB === targetPoints && scoreA < targetPoints);
  if (!hasWinner) {
    throw new Error(`Winner must have ${targetPoints} and loser must have 0–${targetPoints - 1}.`);
  }

  const undoStack = [...(match.undoStack ?? []), takeSnapshot(match)];
  return {
    ...match,
    scoreA,
    scoreB,
    status: 'completed',
    winnerId: scoreA === targetPoints ? match.teamAId : match.teamBId,
    earlyDecision: false,
    earlyReason: null,
    undoStack,
    updatedAt: new Date().toISOString(),
  };
}

export function declareEarlyWinner(
  match: Match,
  winnerId: string,
  reason: EarlyReason = 'Committee Decision',
): Match {
  if (winnerId !== match.teamAId && winnerId !== match.teamBId) {
    throw new Error('Winner must be one of the two teams in the match.');
  }
  const undoStack = [...(match.undoStack ?? []), takeSnapshot(match)];
  return {
    ...match,
    status: 'completed',
    winnerId,
    earlyDecision: true,
    earlyReason: reason,
    undoStack,
    updatedAt: new Date().toISOString(),
  };
}
