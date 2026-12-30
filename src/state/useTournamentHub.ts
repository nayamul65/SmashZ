import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  applyMatchToPlayoffBracket,
  cancelPlayoffMatch,
  computePlayoffSeeds,
  createPlayoffBracket,
  normalizePlayoffBracket,
  playoffMatchToMatch,
  recordPlayoffWalkover,
  scorePlayoffPoint,
  startPlayoffMatch,
  updatePlayoffSets,
} from '../domain/playoff';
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
  PlayoffMatchKey,
  PlayoffSetScore,
  SponsorInfo,
  TournamentHubState,
  TournamentRecord,
  TournamentState,
} from '../domain/types';
import {
  deserializeTournamentFromCloud,
  fetchAllTournaments,
  isSupabaseConfigured,
  supabase,
  type TournamentRow,
  updateTournamentPinInCloud,
  upsertTournamentRow,
} from '../lib/supabase';
import { getActiveAdminPin, saveCustomAdminPin } from '../utils/adminPin';
import { createDefaultSeedState, createEmptyState } from './useTournament';

const HUB_STORAGE_KEY = 'smashz-hub-v1';
const LEGACY_STORAGE_KEY = 'smashz-tournament-v2';

export const DEFAULT_IDIOTS_HUB_SPONSOR: SponsorInfo = {
  label: 'Sponsored by',
  name: 'Learnplus',
  logoUrl: '/learnplus-logo.jpeg',
};

function slugify(input: string): string {
  return (
    input
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || `tournament-${Date.now()}`
  );
}

function isDefaultPlaceholderState(data: TournamentState): boolean {
  if (!data || !Array.isArray(data.teams) || !Array.isArray(data.matches)) return true;
  if (data.teams.length === 0 && data.matches.length === 0) return true;
  if (data.playoffBracket) return false;
  const hasAnyProgress = data.matches.some(
    (m) => m.status !== 'scheduled' || m.scoreA > 0 || m.scoreB > 0 || m.firstPointScored,
  );
  if (hasAnyProgress) return false;
  const hasDefaultPlaceholderNames =
    data.teams.length === 5 &&
    data.teams[0]?.name === 'Shakil & Player 1B' &&
    data.teams[4]?.name === 'Brinto & Player 5B';
  return hasDefaultPlaceholderNames;
}

function createIdiotsHubRecord(data: TournamentState): TournamentRecord {
  const now = new Date().toISOString();
  // Use epoch timestamp for untouched default placeholders so real cloud data always wins
  const updatedAt = isDefaultPlaceholderState(data) ? '1970-01-01T00:00:00.000Z' : now;
  return {
    id: 'idiots-hub',
    name: 'Idiots Hub Badminton Tournament',
    slug: 'idiots-hub',
    status: 'active',
    sponsor: DEFAULT_IDIOTS_HUB_SPONSOR,
    createdAt: now,
    updatedAt,
    data,
  };
}

function saveHub(hub: TournamentHubState): void {
  try {
    localStorage.setItem(HUB_STORAGE_KEY, JSON.stringify(hub));
  } catch {
    // Ignore quota errors in private mode
  }
}

function loadHub(): TournamentHubState {
  try {
    const rawHub = localStorage.getItem(HUB_STORAGE_KEY);
    if (rawHub) {
      const parsed = JSON.parse(rawHub) as TournamentHubState;
      if (parsed && Array.isArray(parsed.tournaments) && parsed.tournaments.length > 0) {
        return {
          ...parsed,
          tournaments: parsed.tournaments.map((t) =>
            t.data.playoffBracket
              ? {
                  ...t,
                  data: {
                    ...t.data,
                    playoffBracket: normalizePlayoffBracket(t.data.playoffBracket),
                  },
                }
              : t,
          ),
        };
      }
    }

    // Safe non-destructive migration from smashz-tournament-v2
    const legacyRaw = localStorage.getItem(LEGACY_STORAGE_KEY);
    let initialData: TournamentState;
    if (legacyRaw) {
      try {
        initialData = JSON.parse(legacyRaw) as TournamentState;
      } catch {
        initialData = createDefaultSeedState();
      }
    } else {
      initialData = createDefaultSeedState();
    }

    const migrated: TournamentHubState = {
      tournaments: [createIdiotsHubRecord(initialData)],
      activeTournamentId: 'idiots-hub',
    };
    saveHub(migrated);
    return migrated;
  } catch {
    return {
      tournaments: [createIdiotsHubRecord(createDefaultSeedState())],
      activeTournamentId: 'idiots-hub',
    };
  }
}

export interface UseTournamentHubOptions {
  onRemotePinChange?: (pin: string) => void;
}

export function useTournamentHub(options: UseTournamentHubOptions = {}) {
  const { onRemotePinChange } = options;
  const [hub, setHub] = useState<TournamentHubState>(loadHub);
  const [online, setOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );
  const [pendingCount, setPendingCount] = useState<number>(0);
  const pendingRecordsRef = useRef<Map<string, TournamentRecord>>(new Map());
  const hubRef = useRef<TournamentHubState>(hub);
  hubRef.current = hub;
  const onRemotePinChangeRef = useRef(onRemotePinChange);
  onRemotePinChangeRef.current = onRemotePinChange;

  const pushRecordToCloud = useCallback(async (record: TournamentRecord) => {
    if (!isSupabaseConfigured) return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      pendingRecordsRef.current.set(record.id, record);
      setPendingCount(pendingRecordsRef.current.size);
      return;
    }
    const ok = await upsertTournamentRow(record, getActiveAdminPin());
    if (ok) {
      pendingRecordsRef.current.delete(record.id);
      setPendingCount(pendingRecordsRef.current.size);
    } else {
      pendingRecordsRef.current.set(record.id, record);
      setPendingCount(pendingRecordsRef.current.size);
    }
  }, []);

  const flushPendingQueue = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setPendingCount(0);
      return;
    }
    const entries = Array.from(pendingRecordsRef.current.values());
    for (const rec of entries) {
      const ok = await upsertTournamentRow(rec, getActiveAdminPin());
      if (ok) {
        pendingRecordsRef.current.delete(rec.id);
      }
    }
    setPendingCount(pendingRecordsRef.current.size);
  }, []);

  const applyRemoteRow = useCallback((row: TournamentRow, forceCloud = false) => {
    if (/^\d{4}$/.test(row.admin_pin?.trim() ?? '')) {
      const remotePin = row.admin_pin.trim();
      try {
        if (getActiveAdminPin() !== remotePin) {
          saveCustomAdminPin(remotePin);
          onRemotePinChangeRef.current?.(remotePin);
        }
      } catch {
        // Ignore storage errors
      }
    }

    setHub((prev) => {
      const existing = prev.tournaments.find((t) => t.id === row.id);
      const localIsPlaceholder = existing ? isDefaultPlaceholderState(existing.data) : true;
      const incomingTime = Date.parse(row.updated_at || '') || 0;
      const existingTime = existing ? Date.parse(existing.updatedAt || '') || 0 : -1;

      if (!forceCloud && existing && !localIsPlaceholder && incomingTime < existingTime) {
        return prev;
      }

      const rawIncoming = deserializeTournamentFromCloud(
        row,
        existing?.data ?? createEmptyState(),
      );
      const incoming = rawIncoming.data.playoffBracket
        ? {
            ...rawIncoming,
            data: {
              ...rawIncoming.data,
              playoffBracket: normalizePlayoffBracket(rawIncoming.data.playoffBracket),
            },
          }
        : rawIncoming;

      // Never replace real local data with an empty/placeholder cloud row
      if (existing && !localIsPlaceholder && isDefaultPlaceholderState(incoming.data)) {
        return prev;
      }

      const tournaments = existing
        ? prev.tournaments.map((t) => (t.id === row.id ? incoming : t))
        : [incoming, ...prev.tournaments];

      const next: TournamentHubState = {
        ...prev,
        tournaments,
        activeTournamentId: prev.activeTournamentId ?? incoming.id,
      };
      hubRef.current = next;
      saveHub(next);
      return next;
    });
  }, []);

  const commitHub = useCallback(
    (updater: TournamentHubState | ((prev: TournamentHubState) => TournamentHubState)) => {
      setHub((prev) => {
        const next = typeof updater === 'function' ? updater(prev) : updater;
        saveHub(next);
        return next;
      });
    },
    [],
  );

  useEffect(() => {
    saveHub(hub);
  }, [hub]);

  // Initial Supabase load & Realtime subscription
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return;
    let cancelled = false;

    const bootstrap = async () => {
      const rows = await fetchAllTournaments();
      if (cancelled || rows === null) return;

      if (rows.length === 0) {
        // Only seed non-placeholder local tournaments into an empty Supabase table
        // so a newly opened spectator device never pushes placeholder teams to cloud.
        for (const rec of hubRef.current.tournaments) {
          if (!isDefaultPlaceholderState(rec.data)) {
            await upsertTournamentRow(rec, getActiveAdminPin());
          }
        }
        return;
      }

      for (const row of rows) {
        applyRemoteRow(row, true);
      }
    };

    void bootstrap();

    const channel = supabase
      .channel('public-tournaments-realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'tournaments' },
        (payload) => {
          if (payload.eventType === 'INSERT' || payload.eventType === 'UPDATE') {
            applyRemoteRow(payload.new as TournamentRow);
          }
        },
      )
      .subscribe();

    return () => {
      cancelled = true;
      void supabase?.removeChannel(channel);
    };
  }, [applyRemoteRow]);

  useEffect(() => {
    const handleOnline = () => {
      setOnline(true);
      void flushPendingQueue();
    };
    const handleOffline = () => setOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [flushPendingQueue]);

  const markWrite = useCallback(() => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setPendingCount((c) => Math.max(c, pendingRecordsRef.current.size) + 1);
    }
  }, []);

  const activeTournament = useMemo(() => {
    return (
      hub.tournaments.find((t) => t.id === hub.activeTournamentId) ??
      hub.tournaments[0] ??
      null
    );
  }, [hub.activeTournamentId, hub.tournaments]);

  const state: TournamentState = activeTournament?.data ?? createEmptyState();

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

        const qualifiedIds = computePlayoffSeeds(teams, matches, config.pointsPerWin);
        const eliminatedSet = new Set(
          teams.filter((t) => !qualifiedIds.includes(t.id)).map((t) => t.id),
        );
        const updatedTeams = teams.map((t) => ({
          ...t,
          eliminatedInRound1: eliminatedSet.has(t.id),
        }));

        const playoffBracket =
          next.playoffBracket ??
          (qualifiedIds.length === 4
            ? createPlayoffBracket(
                qualifiedIds as [string, string, string, string],
                'auto',
              )
            : null);

        return {
          ...next,
          teams: updatedTeams,
          round1Snapshot: snapshot,
          playoffBracket,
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
        const playoffBracket =
          qualifiedIds.length === 4
            ? createPlayoffBracket(
                qualifiedIds as [string, string, string, string],
                'auto',
              )
            : null;
        const r2Matches = generateRound2Matches(qualifiedIds, matches.length + 1);

        return {
          ...next,
          teams: updatedTeams,
          matches: [...matches, ...r2Matches],
          playoffBracket,
          config: { ...config, currentStage: 'round2' },
        };
      }
    }

    return next;
  }, []);

  const commitActiveData = useCallback(
    (updater: (prev: TournamentState) => TournamentState) => {
      markWrite();
      const prevHub = hubRef.current;
      const targetId = prevHub.activeTournamentId ?? prevHub.tournaments[0]?.id;
      if (!targetId) return;

      const now = new Date().toISOString();
      let updatedRecord: TournamentRecord | null = null;
      const tournaments = prevHub.tournaments.map((t) => {
        if (t.id === targetId) {
          updatedRecord = { ...t, data: updater(t.data), updatedAt: now };
          return updatedRecord;
        }
        return t;
      });
      const nextHub: TournamentHubState = { ...prevHub, tournaments };
      hubRef.current = nextHub;
      saveHub(nextHub);
      setHub(nextHub);

      if (updatedRecord) {
        void pushRecordToCloud(updatedRecord);
      }
    },
    [markWrite, pushRecordToCloud],
  );

  // Hub management
  const selectTournament = useCallback(
    (idOrSlug: string): boolean => {
      const match = hub.tournaments.find(
        (t) => t.id === idOrSlug || t.slug === idOrSlug,
      );
      if (!match) return false;
      commitHub((prev) => ({ ...prev, activeTournamentId: match.id }));
      return true;
    },
    [commitHub, hub.tournaments],
  );

  const createTournament = useCallback(
    (name: string, sponsor?: SponsorInfo): TournamentRecord => {
      const cleanName = name.trim() || 'New Tournament';
      const baseSlug = slugify(cleanName);
      const now = new Date().toISOString();
      const prev = hubRef.current;
      const existingSlugs = new Set(prev.tournaments.map((t) => t.slug));
      let uniqueSlug = baseSlug;
      let counter = 2;
      while (existingSlugs.has(uniqueSlug)) {
        uniqueSlug = `${baseSlug}-${counter}`;
        counter += 1;
      }
      const record: TournamentRecord = {
        id: uniqueSlug,
        name: cleanName,
        slug: uniqueSlug,
        status: 'active',
        sponsor: sponsor?.name?.trim()
          ? {
              label: sponsor.label.trim() || 'Sponsored by',
              name: sponsor.name.trim(),
              logoUrl: sponsor.logoUrl.trim(),
            }
          : undefined,
        createdAt: now,
        updatedAt: now,
        data: createEmptyState(),
      };
      const nextHub: TournamentHubState = {
        tournaments: [record, ...prev.tournaments],
        activeTournamentId: record.id,
      };
      hubRef.current = nextHub;
      saveHub(nextHub);
      setHub(nextHub);
      void pushRecordToCloud(record);
      return record;
    },
    [pushRecordToCloud],
  );

  const toggleArchiveTournament = useCallback(
    (id: string) => {
      const prev = hubRef.current;
      let updatedRecord: TournamentRecord | null = null;
      const nextHub: TournamentHubState = {
        ...prev,
        tournaments: prev.tournaments.map((t) => {
          if (t.id === id) {
            updatedRecord = {
              ...t,
              status: t.status === 'active' ? 'archived' : 'active',
              updatedAt: new Date().toISOString(),
            };
            return updatedRecord;
          }
          return t;
        }),
      };
      hubRef.current = nextHub;
      saveHub(nextHub);
      setHub(nextHub);
      if (updatedRecord) {
        void pushRecordToCloud(updatedRecord);
      }
    },
    [pushRecordToCloud],
  );

  const syncAdminPin = useCallback(
    async (newPin: string) => {
      const targetId = hubRef.current.activeTournamentId ?? hubRef.current.tournaments[0]?.id;
      if (!targetId) return;
      await updateTournamentPinInCloud(targetId, newPin);
    },
    [],
  );

  // Active tournament actions
  const updateMatch = useCallback(
    (matchId: string, updater: (m: Match) => Match) => {
      commitActiveData((prev) => {
        const matches = prev.matches.map((m) => (m.id === matchId ? updater(m) : m));
        return checkStageProgression({ ...prev, matches });
      });
    },
    [checkStageProgression, commitActiveData],
  );

  const setupAndStartRound1 = useCallback(
    (inputs: { name?: string; players?: string[] }[]) => {
      const teams = normalizeTeams(inputs);
      const matches = generateRound1Matches(teams);
      commitActiveData(() => ({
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
        playoffBracket: null,
      }));
    },
    [commitActiveData],
  );

  const resetTournament = useCallback(() => {
    commitActiveData(() => createEmptyState());
  }, [commitActiveData]);

  const beginMatch = useCallback(
    (matchId: string, firstServingTeamId: string) => {
      commitActiveData((prev) => {
        const matches = prev.matches.map((m) => {
          if (m.id === matchId) {
            const hasProgress = m.scoreA > 0 || m.scoreB > 0 || m.firstPointScored;
            if (hasProgress && m.status === 'scheduled') {
              return { ...m, status: 'live' as const, updatedAt: new Date().toISOString() };
            }
            return startMatch(m, firstServingTeamId);
          }
          if (m.status === 'live') {
            return { ...m, status: 'scheduled' as const, updatedAt: new Date().toISOString() };
          }
          return m;
        });
        return { ...prev, matches };
      });
    },
    [commitActiveData],
  );

  const point = useCallback(
    (matchId: string) => {
      updateMatch(matchId, (m) => scorePoint(m, state.config.targetPoints));
    },
    [state.config.targetPoints, updateMatch],
  );

  const sideOutAction = useCallback(
    (matchId: string) => updateMatch(matchId, sideOut),
    [updateMatch],
  );

  const undoAction = useCallback(
    (matchId: string) => updateMatch(matchId, undoLastAction),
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
      commitActiveData((prev) => {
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
              turnStartedAt14: false,
              winnerId: null,
              earlyDecision: false,
              earlyReason: null,
              updatedAt: new Date().toISOString(),
              undoStack: [],
            };

        const matches = existingPlayIn
          ? prev.matches.map((m) => (m.id === existingPlayIn.id ? playInMatch : m))
          : [...prev.matches, playInMatch];

        return { ...prev, lotteryPairing: pairing, matches };
      });
    },
    [commitActiveData],
  );

  const addTiebreaker = useCallback(
    (teamAId: string, teamBId: string, forStage: 'round1' | 'round2') => {
      commitActiveData((prev) => ({
        ...prev,
        matches: [
          ...prev.matches,
          generateTiebreakerMatch(teamAId, teamBId, prev.matches.length + 1, forStage),
        ],
      }));
    },
    [commitActiveData],
  );

  const updateTeam = useCallback(
    (teamId: string, name: string, players: string[]) => {
      commitActiveData((prev) => {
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
    [commitActiveData],
  );

  const importBackupState = useCallback(
    (rawJson: string): { ok: boolean; error?: string } => {
      try {
        const parsed = JSON.parse(rawJson) as TournamentState;
        if (
          !parsed ||
          !parsed.config ||
          !Array.isArray(parsed.teams) ||
          !Array.isArray(parsed.matches)
        ) {
          return { ok: false, error: 'Invalid backup file format.' };
        }
        commitActiveData(() => parsed);
        return { ok: true };
      } catch {
        return { ok: false, error: 'Could not parse JSON backup file.' };
      }
    },
    [commitActiveData],
  );

  // Page Playoff actions
  const generateAutoPlayoff = useCallback(() => {
    commitActiveData((prev) => {
      const seeds = computePlayoffSeeds(prev.teams, prev.matches, prev.config.pointsPerWin);
      if (seeds.length < 4) return prev;
      const bracket = createPlayoffBracket(
        seeds as [string, string, string, string],
        'auto',
      );
      const eliminatedIds = new Set(
        prev.teams.filter((t) => !seeds.includes(t.id)).map((t) => t.id),
      );
      return {
        ...prev,
        teams: prev.teams.map((t) => ({
          ...t,
          eliminatedInRound1: eliminatedIds.has(t.id),
        })),
        playoffBracket: bracket,
        config: { ...prev.config, currentStage: 'round2' },
      };
    });
  }, [commitActiveData]);

  const generateManualPlayoff = useCallback(
    (seeds: [string, string, string, string]) => {
      commitActiveData((prev) => {
        const bracket = createPlayoffBracket(seeds, 'manual');
        const eliminatedIds = new Set(
          prev.teams.filter((t) => !seeds.includes(t.id)).map((t) => t.id),
        );
        return {
          ...prev,
          teams: prev.teams.map((t) => ({
            ...t,
            eliminatedInRound1: eliminatedIds.has(t.id),
          })),
          playoffBracket: bracket,
          config: { ...prev.config, currentStage: 'round2' },
        };
      });
    },
    [commitActiveData],
  );

  const beginPlayoffMatch = useCallback(
    (key: PlayoffMatchKey) => {
      commitActiveData((prev) => {
        if (!prev.playoffBracket) return prev;
        return {
          ...prev,
          playoffBracket: startPlayoffMatch(prev.playoffBracket, key),
        };
      });
    },
    [commitActiveData],
  );

  const addPlayoffPoint = useCallback(
    (key: PlayoffMatchKey, side: 'A' | 'B') => {
      commitActiveData((prev) => {
        if (!prev.playoffBracket) return prev;
        const playoffBracket = scorePlayoffPoint(prev.playoffBracket, key, side);
        const fDone =
          playoffBracket.matches.F.status === 'completed' ||
          playoffBracket.matches.F.status === 'walkover' ||
          playoffBracket.matches.F.status === 'canceled';
        return {
          ...prev,
          playoffBracket,
          config: fDone ? { ...prev.config, currentStage: 'completed' } : prev.config,
        };
      });
    },
    [commitActiveData],
  );

  const setPlayoffMatchSets = useCallback(
    (key: PlayoffMatchKey, sets: PlayoffSetScore[]) => {
      commitActiveData((prev) => {
        if (!prev.playoffBracket) return prev;
        const playoffBracket = updatePlayoffSets(prev.playoffBracket, key, sets);
        const fDone =
          playoffBracket.matches.F.status === 'completed' ||
          playoffBracket.matches.F.status === 'walkover' ||
          playoffBracket.matches.F.status === 'canceled';
        return {
          ...prev,
          playoffBracket,
          config: fDone ? { ...prev.config, currentStage: 'completed' } : prev.config,
        };
      });
    },
    [commitActiveData],
  );

  const walkoverPlayoffMatch = useCallback(
    (key: PlayoffMatchKey, winnerId: string) => {
      commitActiveData((prev) => {
        if (!prev.playoffBracket) return prev;
        const playoffBracket = recordPlayoffWalkover(prev.playoffBracket, key, winnerId);
        const fDone = key === 'F';
        return {
          ...prev,
          playoffBracket,
          config: fDone ? { ...prev.config, currentStage: 'completed' } : prev.config,
        };
      });
    },
    [commitActiveData],
  );

  const beginPlayoffScoring = useCallback(
    (key: PlayoffMatchKey, firstServingTeamId: string) => {
      commitActiveData((prev) => {
        if (!prev.playoffBracket) return prev;
        const pm = prev.playoffBracket.matches[key];
        if (pm.status === 'locked' || !pm.teamAId || !pm.teamBId) return prev;
        const asMatch = playoffMatchToMatch(pm);
        const started = startMatch(asMatch, firstServingTeamId);
        // Pause any other live match (Round 1 or playoff)
        const pausedMatches = prev.matches.map((m) =>
          m.status === 'live'
            ? { ...m, status: 'scheduled' as const, updatedAt: new Date().toISOString() }
            : m,
        );
        const playoffBracket = applyMatchToPlayoffBracket(prev.playoffBracket, key, started);
        return { ...prev, matches: pausedMatches, playoffBracket };
      });
    },
    [commitActiveData],
  );

  const updatePlayoffScoring = useCallback(
    (key: PlayoffMatchKey, updater: (m: Match) => Match) => {
      commitActiveData((prev) => {
        if (!prev.playoffBracket) return prev;
        const pm = prev.playoffBracket.matches[key];
        const nextMatch = updater(playoffMatchToMatch(pm));
        const playoffBracket = applyMatchToPlayoffBracket(prev.playoffBracket, key, nextMatch);
        const fDone =
          playoffBracket.matches.F.status === 'completed' ||
          playoffBracket.matches.F.status === 'walkover' ||
          playoffBracket.matches.F.status === 'canceled';
        return {
          ...prev,
          playoffBracket,
          config: fDone ? { ...prev.config, currentStage: 'completed' } : prev.config,
        };
      });
    },
    [commitActiveData],
  );

  const resetPlayoffMatch = useCallback(
    (key: PlayoffMatchKey) => {
      commitActiveData((prev) => {
        if (!prev.playoffBracket) return prev;
        const pm = prev.playoffBracket.matches[key];
        if (pm.status === 'locked' || !pm.teamAId || !pm.teamBId) return prev;

        const resetMatch: Match = {
          ...playoffMatchToMatch(pm),
          scoreA: 0,
          scoreB: 0,
          status: 'scheduled',
          winnerId: null,
          servingTeamId: pm.teamAId,
          serverNumber: 1,
          firstPointScored: false,
          dropUsedA: false,
          dropUsedB: false,
          turnStartedAt14: false,
          earlyDecision: false,
          earlyReason: null,
          undoStack: [],
          updatedAt: new Date().toISOString(),
        };

        const playoffBracket = applyMatchToPlayoffBracket(prev.playoffBracket, key, resetMatch);
        // Ensure sets shows 0–0 on the card immediately
        playoffBracket.matches[key] = {
          ...playoffBracket.matches[key],
          status: 'scheduled',
          sets: [{ a: 0, b: 0 }],
          winnerId: null,
          loserId: null,
          reason: null,
          undoStack: [],
        };

        return {
          ...prev,
          playoffBracket,
          config:
            key === 'F' && prev.config.currentStage === 'completed'
              ? { ...prev.config, currentStage: 'round2' }
              : prev.config,
        };
      });
    },
    [commitActiveData],
  );

  const cancelPlayoffMatchAction = useCallback(
    (key: PlayoffMatchKey) => {
      commitActiveData((prev) => {
        if (!prev.playoffBracket) return prev;
        const playoffBracket = cancelPlayoffMatch(prev.playoffBracket, key);
        const fDone = key === 'F';
        return {
          ...prev,
          playoffBracket,
          config: fDone ? { ...prev.config, currentStage: 'completed' } : prev.config,
        };
      });
    },
    [commitActiveData],
  );

  return {
    hub,
    activeTournament,
    state,
    online,
    pendingCount,
    selectTournament,
    createTournament,
    toggleArchiveTournament,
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
    generateAutoPlayoff,
    generateManualPlayoff,
    beginPlayoffMatch,
    addPlayoffPoint,
    setPlayoffMatchSets,
    walkoverPlayoffMatch,
    beginPlayoffScoring,
    updatePlayoffScoring,
    resetPlayoffMatch,
    cancelPlayoffMatch: cancelPlayoffMatchAction,
    syncAdminPin,
  };
}
