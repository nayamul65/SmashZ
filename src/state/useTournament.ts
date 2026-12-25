import { useCallback, useEffect, useState } from 'react';
import {
  declareEarlyWinner,
  scorePoint,
  setDirectFinalScore,
  sideOut,
  startMatch,
  undoLastAction,
} from '../domain/scoring';
import {
  computeStandings,
  createLotteryPairing,
  createRound1Snapshot,
  generateFinalMatch,
  generateRound1Matches,
  generateRound2Matches,
  generateTiebreakerMatch,
  isAllFiveTiedOnPoints,
  normalizeTeams,
} from '../domain/scheduling';
import type {
  EarlyReason,
  LotteryPairing,
  Match,
  TournamentState,
} from '../domain/types';

const STORAGE_KEY = 'smashz-tournament-v2';

export function createDefaultSeedState(): TournamentState {
  const teams = [
    { id: 't1', name: 'Shakil & Player 1B', players: ['Shakil', 'Player 1B'], eliminatedInRound1: false },
    { id: 't2', name: 'Rishad & Player 2B', players: ['Rishad', 'Player 2B'], eliminatedInRound1: false },
    { id: 't3', name: 'Tamim & Player 3B', players: ['Tamim', 'Player 3B'], eliminatedInRound1: false },
    { id: 't4', name: 'Nirov & Player 4B', players: ['Nirov', 'Player 4B'], eliminatedInRound1: false },
    { id: 't5', name: 'Brinto & Player 5B', players: ['Brinto', 'Player 5B'], eliminatedInRound1: false },
  ];

  const pairings: [string, string][] = [
    ['t1', 't2'], // Match 01: Shakil vs Rishad
    ['t3', 't4'], // Match 02: Tamim vs Nirov
    ['t5', 't1'], // Match 03: Brinto vs Shakil
    ['t2', 't3'], // Match 04: Rishad vs Tamim
    ['t4', 't5'], // Match 05: Nirov vs Brinto
    ['t1', 't3'], // Match 06: Shakil vs Tamim
    ['t2', 't4'], // Match 07: Rishad vs Nirov
    ['t3', 't5'], // Match 08: Tamim vs Brinto
    ['t1', 't4'], // Match 09: Shakil vs Nirov
    ['t2', 't5'], // Match 10: Rishad vs Brinto
  ];

  const now = new Date().toISOString();
  const matches: Match[] = pairings.map(([teamAId, teamBId], idx) => ({
    id: `r1-m${idx + 1}`,
    stage: 'round1',
    matchOrder: idx + 1,
    court: 'Court 1',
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
    updatedAt: now,
    undoStack: [],
  }));

  return {
    config: {
      targetPoints: 15,
      pointsPerWin: 2,
      currentStage: 'round1',
      round1SnapshotSaved: false,
    },
    teams,
    matches,
    round1Snapshot: null,
    lotteryPairing: null,
  };
}

export function createEmptyState(): TournamentState {
  return {
    config: {
      targetPoints: 15,
      pointsPerWin: 2,
      currentStage: 'setup',
      round1SnapshotSaved: false,
    },
    teams: [],
    matches: [],
    round1Snapshot: null,
    lotteryPairing: null,
  };
}

function saveState(next: TournamentState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore quota errors in private mode
  }
}

function loadState(): TournamentState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultSeedState();
    return JSON.parse(raw) as TournamentState;
  } catch {
    return createDefaultSeedState();
  }
}

export function useTournament() {
  const [state, setState] = useState<TournamentState>(loadState);
  const [online, setOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );
  const [pendingCount, setPendingCount] = useState<number>(0);

  const commitState = useCallback(
    (updater: TournamentState | ((prev: TournamentState) => TournamentState)) => {
      setState((prev) => {
        const next = typeof updater === 'function' ? updater(prev) : updater;
        saveState(next);
        return next;
      });
    },
    [],
  );

  useEffect(() => {
    saveState(state);
  }, [state]);

  useEffect(() => {
    const handleOnline = () => {
      setOnline(true);
      setPendingCount(0);
    };
    const handleOffline = () => setOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const markWrite = useCallback(() => {
    if (!navigator.onLine) {
      setPendingCount((c) => c + 1);
    }
  }, []);

  const checkStageProgression = useCallback((next: TournamentState): TournamentState => {
    const { config, teams, matches } = next;

    if (config.currentStage === 'round1') {
      const r1Matches = matches.filter((m) => m.stage === 'round1');
      if (r1Matches.length === 10 && r1Matches.every((m) => m.status === 'completed')) {
        const rows = computeStandings(teams, matches, 'round1', config.pointsPerWin);
        const snapshot = next.round1Snapshot ?? createRound1Snapshot(rows);

        if (isAllFiveTiedOnPoints(rows)) {
          return {
            ...next,
            round1Snapshot: snapshot,
            config: { ...config, currentStage: 'lottery_playin', round1SnapshotSaved: true },
          };
        }

        const qualifiedIds = rows.slice(0, 4).map((r) => r.teamId);
        const eliminatedIds = new Set(rows.slice(4).map((r) => r.teamId));
        const updatedTeams = teams.map((t) => ({
          ...t,
          eliminatedInRound1: eliminatedIds.has(t.id),
        }));
        const r2Matches = generateRound2Matches(qualifiedIds, matches.length + 1);

        return {
          ...next,
          teams: updatedTeams,
          matches: [...matches, ...r2Matches],
          round1Snapshot: snapshot,
          config: { ...config, currentStage: 'round2', round1SnapshotSaved: true },
        };
      }
    }

    if (config.currentStage === 'lottery_playin') {
      const playIn = matches.find((m) => m.stage === 'lottery_playin');
      if (playIn && playIn.status === 'completed' && playIn.winnerId && next.lotteryPairing) {
        const loserId =
          playIn.winnerId === playIn.teamAId ? playIn.teamBId : playIn.teamAId;
        const qualifiedIds = [playIn.winnerId, ...next.lotteryPairing.byeTeamIds];
        const updatedTeams = teams.map((t) => ({
          ...t,
          eliminatedInRound1: t.id === loserId,
        }));
        const r2Matches = generateRound2Matches(qualifiedIds, matches.length + 1);

        return {
          ...next,
          teams: updatedTeams,
          matches: [...matches, ...r2Matches],
          config: { ...config, currentStage: 'round2' },
        };
      }
    }

    if (config.currentStage === 'round2') {
      const r2Matches = matches.filter((m) => m.stage === 'round2');
      if (r2Matches.length > 0 && r2Matches.every((m) => m.status === 'completed')) {
        const activeTeams = teams.filter((t) => !t.eliminatedInRound1);
        const rows = computeStandings(activeTeams, matches, 'round2', config.pointsPerWin);
        if (rows.length >= 2) {
          const finalMatch = generateFinalMatch(
            rows[0].teamId,
            rows[1].teamId,
            matches.length + 1,
          );
          return {
            ...next,
            matches: [...matches, finalMatch],
            config: { ...config, currentStage: 'final' },
          };
        }
      }
    }

    if (config.currentStage === 'final') {
      const finalMatch = matches.find((m) => m.stage === 'final');
      if (finalMatch && finalMatch.status === 'completed' && finalMatch.winnerId) {
        return {
          ...next,
          config: { ...config, currentStage: 'completed' },
        };
      }
    }

    return next;
  }, []);

  const updateMatch = useCallback(
    (matchId: string, updater: (m: Match) => Match) => {
      markWrite();
      commitState((prev) => {
        const matches = prev.matches.map((m) => (m.id === matchId ? updater(m) : m));
        return checkStageProgression({ ...prev, matches });
      });
    },
    [checkStageProgression, commitState, markWrite],
  );

  const setupAndStartRound1 = useCallback(
    (inputs: { name?: string; players?: string[] }[]) => {
      markWrite();
      const teams = normalizeTeams(inputs);
      const matches = generateRound1Matches(teams);
      commitState({
        config: {
          targetPoints: 15,
          pointsPerWin: 2,
          currentStage: 'round1',
          round1SnapshotSaved: false,
        },
        teams,
        matches,
        round1Snapshot: null,
        lotteryPairing: null,
      });
    },
    [commitState, markWrite],
  );

  const resetTournament = useCallback(() => {
    markWrite();
    commitState(createEmptyState());
  }, [commitState, markWrite]);

  const beginMatch = useCallback(
    (matchId: string, firstServingTeamId: string) => {
      markWrite();
      commitState((prev) => {
        const matches = prev.matches.map((m) => {
          if (m.id === matchId) {
            const hasProgress =
              m.scoreA > 0 || m.scoreB > 0 || m.firstPointScored;
            if (hasProgress && m.status === 'scheduled') {
              return {
                ...m,
                status: 'live' as const,
                updatedAt: new Date().toISOString(),
              };
            }
            return startMatch(m, firstServingTeamId);
          }
          if (m.status === 'live') {
            return {
              ...m,
              status: 'scheduled' as const,
              updatedAt: new Date().toISOString(),
            };
          }
          return m;
        });
        return { ...prev, matches };
      });
    },
    [commitState, markWrite],
  );

  const importBackupState = useCallback(
    (rawJson: string): { ok: boolean; error?: string } => {
      try {
        const parsed = JSON.parse(rawJson) as TournamentState;
        if (!parsed || !parsed.config || !Array.isArray(parsed.teams) || !Array.isArray(parsed.matches)) {
          return { ok: false, error: 'Invalid backup file format.' };
        }
        markWrite();
        commitState(parsed);
        return { ok: true };
      } catch {
        return { ok: false, error: 'Could not parse JSON backup file.' };
      }
    },
    [commitState, markWrite],
  );

  const point = useCallback(
    (matchId: string) => {
      updateMatch(matchId, (m) => scorePoint(m, state.config.targetPoints));
    },
    [state.config.targetPoints, updateMatch],
  );

  const sideOutAction = useCallback(
    (matchId: string) => {
      updateMatch(matchId, sideOut);
    },
    [updateMatch],
  );

  const undoAction = useCallback(
    (matchId: string) => {
      updateMatch(matchId, undoLastAction);
    },
    [updateMatch],
  );

  const setFinalScore = useCallback(
    (matchId: string, scoreA: number, scoreB: number) => {
      updateMatch(matchId, (m) =>
        setDirectFinalScore(m, scoreA, scoreB, state.config.targetPoints),
      );
    },
    [state.config.targetPoints, updateMatch],
  );

  const declareWinnerEarly = useCallback(
    (matchId: string, winnerId: string, reason: EarlyReason) => {
      updateMatch(matchId, (m) => declareEarlyWinner(m, winnerId, reason));
    },
    [updateMatch],
  );

  const runDigitalLottery = useCallback(
    (override?: LotteryPairing) => {
      markWrite();
      commitState((prev) => {
        const pairing = override ?? createLotteryPairing(prev.teams);
        const existingPlayIn = prev.matches.find((m) => m.stage === 'lottery_playin');
        const playInMatch: Match = existingPlayIn
          ? {
              ...existingPlayIn,
              teamAId: pairing.playInTeamAId,
              teamBId: pairing.playInTeamBId,
              servingTeamId: pairing.playInTeamAId,
              status: 'scheduled',
              scoreA: 0,
              scoreB: 0,
              winnerId: null,
            }
          : {
              id: 'lottery-playin-1',
              stage: 'lottery_playin',
              matchOrder: prev.matches.length + 1,
              court: 'Court 1',
              teamAId: pairing.playInTeamAId,
              teamBId: pairing.playInTeamBId,
              status: 'scheduled',
              scoreA: 0,
              scoreB: 0,
              servingTeamId: pairing.playInTeamAId,
              serverNumber: 1,
              firstPointScored: false,
              dropUsedA: false,
              dropUsedB: false,
              winnerId: null,
              earlyDecision: false,
              earlyReason: null,
              updatedAt: new Date().toISOString(),
              undoStack: [],
            };

        const matches = existingPlayIn
          ? prev.matches.map((m) => (m.id === existingPlayIn.id ? playInMatch : m))
          : [...prev.matches, playInMatch];

        return {
          ...prev,
          lotteryPairing: pairing,
          matches,
        };
      });
    },
    [markWrite],
  );

  const addTiebreaker = useCallback(
    (teamAId: string, teamBId: string, forStage: 'round1' | 'round2') => {
      markWrite();
      commitState((prev) => {
        const tb = generateTiebreakerMatch(
          teamAId,
          teamBId,
          prev.matches.length + 1,
          forStage,
        );
        return {
          ...prev,
          matches: [...prev.matches, tb],
        };
      });
    },
    [markWrite],
  );

  const updateTeam = useCallback(
    (teamId: string, name: string, players: string[]) => {
      markWrite();
      commitState((prev) => {
        const cleanPlayers = players.map((p) => p.trim()).filter(Boolean);
        const cleanName =
          name.trim() ||
          (cleanPlayers.length >= 2
            ? `${cleanPlayers[0]} & ${cleanPlayers[1]}`
            : cleanPlayers[0] || teamId);

        const teams = prev.teams.map((t) =>
          t.id === teamId ? { ...t, name: cleanName, players: cleanPlayers } : t,
        );
        const round1Snapshot = prev.round1Snapshot
          ? {
              ...prev.round1Snapshot,
              rows: prev.round1Snapshot.rows.map((r) =>
                r.teamId === teamId ? { ...r, teamName: cleanName } : r,
              ),
            }
          : null;

        return { ...prev, teams, round1Snapshot };
      });
    },
    [markWrite],
  );

  return {
    state,
    online,
    pendingCount,
    setupAndStartRound1,
    resetTournament,
    beginMatch,
    point,
    sideOut: sideOutAction,
    undo: undoAction,
    setFinalScore,
    declareWinnerEarly,
    runDigitalLottery,
    addTiebreaker,
    updateTeam,
    importBackupState,
  };
}
