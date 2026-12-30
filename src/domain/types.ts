export type TournamentStage =
  | 'setup'
  | 'round1'
  | 'lottery_playin'
  | 'round2'
  | 'final'
  | 'completed';

export type MatchStage = 'round1' | 'lottery_playin' | 'round2' | 'final' | 'tiebreaker';

export type MatchStatus = 'scheduled' | 'live' | 'completed';

export type EarlyReason =
  | 'Walkover / Forfeit'
  | 'Injury / Retired'
  | 'Committee Decision';

export type TeamStatus = 'Round 1' | 'Round 2' | 'Eliminated' | 'Finalist' | 'Champion';

export interface TournamentConfig {
  targetPoints: number;
  pointsPerWin: number;
  currentStage: TournamentStage;
  round1SnapshotSaved?: boolean;
}

export interface Team {
  id: string;
  name: string;
  players: string[];
  eliminatedInRound1: boolean;
}

export interface MatchSnapshot {
  scoreA: number;
  scoreB: number;
  servingTeamId: string;
  serverNumber: 1 | 2;
  firstPointScored: boolean;
  dropUsedA: boolean;
  dropUsedB: boolean;
  turnStartedAt14?: boolean;
  status: MatchStatus;
  winnerId: string | null;
  earlyDecision: boolean;
  earlyReason: EarlyReason | null;
}

export interface Match {
  id: string;
  stage: MatchStage;
  matchOrder: number;
  court: string;
  teamAId: string;
  teamBId: string;
  status: MatchStatus;
  scoreA: number;
  scoreB: number;
  servingTeamId: string;
  serverNumber: 1 | 2;
  firstPointScored: boolean;
  dropUsedA: boolean;
  dropUsedB: boolean;
  turnStartedAt14?: boolean;
  winnerId: string | null;
  earlyDecision: boolean;
  earlyReason: EarlyReason | null;
  updatedAt: string;
  /** Optional tiebreaker target stage if stage === 'tiebreaker' */
  tiebreakerFor?: 'round1' | 'round2';
  /** In-memory/local undo stack for point-by-point scoring */
  undoStack?: MatchSnapshot[];
}

export interface StandingsRow {
  teamId: string;
  teamName: string;
  played: number;
  wins: number;
  losses: number;
  pf: number;
  pa: number;
  pd: number;
  pts: number;
  tiedAtCut?: boolean;
}

export interface StandingsSnapshot {
  id: string;
  stage: 'round1';
  createdAt: string;
  rows: StandingsRow[];
}

export interface LotteryPairing {
  playInTeamAId: string;
  playInTeamBId: string;
  byeTeamIds: string[];
}

export interface SyncQueueItem {
  id: string;
  collection: 'config' | 'teams' | 'matches' | 'snapshots';
  docId: string;
  payload: unknown;
  createdAt: string;
}

export interface SponsorInfo {
  label: string;
  name: string;
  logoUrl: string;
}

export type PlayoffMatchKey = 'Q1' | 'E' | 'Q2' | 'F';

export type PlayoffMatchStatus =
  | 'locked'
  | 'scheduled'
  | 'live'
  | 'completed'
  | 'walkover'
  | 'canceled';

export interface PlayoffSetScore {
  a: number;
  b: number;
}

export interface PlayoffMatch {
  key: PlayoffMatchKey;
  label: string;
  teamAId: string | null;
  teamBId: string | null;
  seedA: number | null;
  seedB: number | null;
  status: PlayoffMatchStatus;
  sets: PlayoffSetScore[];
  winnerId: string | null;
  loserId: string | null;
  reason?: string | null;
  dependencyLabel?: string | null;
  updatedAt: string;
  /** Shared live scoring engine fields (identical to Round 1 Match) */
  servingTeamId?: string;
  serverNumber?: 1 | 2;
  firstPointScored?: boolean;
  dropUsedA?: boolean;
  dropUsedB?: boolean;
  turnStartedAt14?: boolean;
  earlyDecision?: boolean;
  earlyReason?: EarlyReason | null;
  undoStack?: MatchSnapshot[];
}

export interface PlayoffBracket {
  seeds: [string, string, string, string];
  matches: Record<PlayoffMatchKey, PlayoffMatch>;
  mode: 'auto' | 'manual';
  generatedAt: string;
}

export interface TournamentState {
  config: TournamentConfig;
  teams: Team[];
  matches: Match[];
  round1Snapshot: StandingsSnapshot | null;
  lotteryPairing: LotteryPairing | null;
  playoffBracket?: PlayoffBracket | null;
}

export interface TournamentRecord {
  id: string;
  name: string;
  slug: string;
  status: 'active' | 'archived';
  sponsor?: SponsorInfo;
  createdAt: string;
  updatedAt: string;
  data: TournamentState;
}

export interface TournamentHubState {
  tournaments: TournamentRecord[];
  activeTournamentId: string | null;
}
