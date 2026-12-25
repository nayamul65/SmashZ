export type TeamStatus = 'Round 1' | 'Round 2' | 'Eliminated' | 'Finalist' | 'Champion';

export interface MockTeam {
  id: string;
  name: string;
  players: string[];
  status: TeamStatus;
  played: number;
  wins: number;
  losses: number;
  pf: number;
  pa: number;
  pd: number;
  pts: number;
  history: {
    id: string;
    opponentId: string;
    opponentName: string;
    scoreFor: number;
    scoreAgainst: number;
    result: 'W' | 'L';
    stage: string;
    earlyReason?: string;
  }[];
}

export interface MockMatch {
  id: string;
  matchOrder: number;
  stageLabel: string;
  court: string;
  teamAId: string;
  teamAName: string;
  teamBId: string;
  teamBName: string;
  scoreA: number;
  scoreB: number;
  status: 'scheduled' | 'live' | 'completed';
  servingTeamId?: string;
  serverNumber?: 1 | 2;
  oneServeRule?: boolean;
  winnerId?: string;
  earlyReason?: string;
}

export const MOCK_TEAMS: MockTeam[] = [
  {
    id: 't1',
    name: 'Shuttle Kings',
    players: ['Rafiq Hasan', 'Tanvir Ahmed'],
    status: 'Finalist',
    played: 4,
    wins: 4,
    losses: 0,
    pf: 60,
    pa: 38,
    pd: 22,
    pts: 8,
    history: [
      { id: 'h1', opponentId: 't2', opponentName: 'Net Ninjas', scoreFor: 15, scoreAgainst: 11, result: 'W', stage: 'Round 1' },
      { id: 'h2', opponentId: 't5', opponentName: 'Baseline Crew', scoreFor: 15, scoreAgainst: 8, result: 'W', stage: 'Round 1' },
      { id: 'h3', opponentId: 't3', opponentName: 'Drop Shotters', scoreFor: 15, scoreAgainst: 10, result: 'W', stage: 'Round 1' },
      { id: 'h4', opponentId: 't4', opponentName: 'Clear & Smash', scoreFor: 15, scoreAgainst: 9, result: 'W', stage: 'Round 1' },
    ],
  },
  {
    id: 't2',
    name: 'Net Ninjas',
    players: ['Sadia Rahman', 'Nabila Islam'],
    status: 'Round 2',
    played: 4,
    wins: 3,
    losses: 1,
    pf: 56,
    pa: 43,
    pd: 13,
    pts: 6,
    history: [
      { id: 'h5', opponentId: 't1', opponentName: 'Shuttle Kings', scoreFor: 11, scoreAgainst: 15, result: 'L', stage: 'Round 1' },
      { id: 'h6', opponentId: 't3', opponentName: 'Drop Shotters', scoreFor: 15, scoreAgainst: 12, result: 'W', stage: 'Round 1' },
      { id: 'h7', opponentId: 't4', opponentName: 'Clear & Smash', scoreFor: 15, scoreAgainst: 9, result: 'W', stage: 'Round 1' },
      { id: 'h8', opponentId: 't5', opponentName: 'Baseline Crew', scoreFor: 15, scoreAgainst: 7, result: 'W', stage: 'Round 1', earlyReason: 'Walkover / Forfeit' },
    ],
  },
  {
    id: 't3',
    name: 'Drop Shotters',
    players: ['Imran Kabir', 'Fahim Chowdhury'],
    status: 'Round 2',
    played: 4,
    wins: 2,
    losses: 2,
    pf: 49,
    pa: 50,
    pd: -1,
    pts: 4,
    history: [
      { id: 'h9', opponentId: 't4', opponentName: 'Clear & Smash', scoreFor: 15, scoreAgainst: 12, result: 'W', stage: 'Round 1' },
      { id: 'h10', opponentId: 't2', opponentName: 'Net Ninjas', scoreFor: 12, scoreAgainst: 15, result: 'L', stage: 'Round 1' },
      { id: 'h11', opponentId: 't1', opponentName: 'Shuttle Kings', scoreFor: 10, scoreAgainst: 15, result: 'L', stage: 'Round 1' },
      { id: 'h12', opponentId: 't5', opponentName: 'Baseline Crew', scoreFor: 12, scoreAgainst: 8, result: 'W', stage: 'Round 1', earlyReason: 'Injury / Retired' },
    ],
  },
  {
    id: 't4',
    name: 'Clear & Smash',
    players: ['Arif Mahmud', 'Zarin Tasnim'],
    status: 'Eliminated',
    played: 4,
    wins: 1,
    losses: 3,
    pf: 46,
    pa: 54,
    pd: -8,
    pts: 2,
    history: [
      { id: 'h13', opponentId: 't3', opponentName: 'Drop Shotters', scoreFor: 12, scoreAgainst: 15, result: 'L', stage: 'Round 1' },
      { id: 'h14', opponentId: 't5', opponentName: 'Baseline Crew', scoreFor: 15, scoreAgainst: 9, result: 'W', stage: 'Round 1' },
      { id: 'h15', opponentId: 't2', opponentName: 'Net Ninjas', scoreFor: 9, scoreAgainst: 15, result: 'L', stage: 'Round 1' },
      { id: 'h16', opponentId: 't1', opponentName: 'Shuttle Kings', scoreFor: 10, scoreAgainst: 15, result: 'L', stage: 'Round 1' },
    ],
  },
  {
    id: 't5',
    name: 'Baseline Crew',
    players: ['Mehedi Hasan', 'Rima Akter'],
    status: 'Eliminated',
    played: 4,
    wins: 0,
    losses: 4,
    pf: 34,
    pa: 60,
    pd: -26,
    pts: 0,
    history: [
      { id: 'h17', opponentId: 't1', opponentName: 'Shuttle Kings', scoreFor: 8, scoreAgainst: 15, result: 'L', stage: 'Round 1' },
      { id: 'h18', opponentId: 't4', opponentName: 'Clear & Smash', scoreFor: 9, scoreAgainst: 15, result: 'L', stage: 'Round 1' },
      { id: 'h19', opponentId: 't3', opponentName: 'Drop Shotters', scoreFor: 10, scoreAgainst: 15, result: 'L', stage: 'Round 1' },
      { id: 'h20', opponentId: 't2', opponentName: 'Net Ninjas', scoreFor: 7, scoreAgainst: 15, result: 'L', stage: 'Round 1' },
    ],
  },
];

export const MOCK_LIVE_MATCH: MockMatch = {
  id: 'm11',
  matchOrder: 11,
  stageLabel: 'Round 2 • Match 11',
  court: 'Court 1',
  teamAId: 't1',
  teamAName: 'Shuttle Kings',
  teamBId: 't2',
  teamBName: 'Net Ninjas',
  scoreA: 14,
  scoreB: 12,
  status: 'live',
  servingTeamId: 't1',
  serverNumber: 1,
  oneServeRule: true,
};

export const MOCK_SCHEDULE: MockMatch[] = [
  {
    id: 'm1',
    matchOrder: 1,
    stageLabel: 'Round 1',
    court: 'Court 1',
    teamAId: 't1',
    teamAName: 'Shuttle Kings',
    teamBId: 't2',
    teamBName: 'Net Ninjas',
    scoreA: 15,
    scoreB: 11,
    status: 'completed',
    winnerId: 't1',
  },
  {
    id: 'm2',
    matchOrder: 2,
    stageLabel: 'Round 1',
    court: 'Court 1',
    teamAId: 't3',
    teamAName: 'Drop Shotters',
    teamBId: 't4',
    teamBName: 'Clear & Smash',
    scoreA: 15,
    scoreB: 12,
    status: 'completed',
    winnerId: 't3',
  },
  {
    id: 'm11',
    matchOrder: 11,
    stageLabel: 'Round 2',
    court: 'Court 1',
    teamAId: 't1',
    teamAName: 'Shuttle Kings',
    teamBId: 't2',
    teamBName: 'Net Ninjas',
    scoreA: 14,
    scoreB: 12,
    status: 'live',
    servingTeamId: 't1',
    serverNumber: 1,
    oneServeRule: true,
  },
  {
    id: 'm12',
    matchOrder: 12,
    stageLabel: 'Round 2',
    court: 'Court 1',
    teamAId: 't2',
    teamAName: 'Net Ninjas',
    teamBId: 't3',
    teamBName: 'Drop Shotters',
    scoreA: 0,
    scoreB: 0,
    status: 'scheduled',
  },
];
