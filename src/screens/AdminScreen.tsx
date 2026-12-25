import { useRef, useState } from 'react';
import {
  Download,
  KeyRound,
  Link2,
  ListChecks,
  Lock,
  Pencil,
  Shuffle,
  Trash2,
  Trophy,
  Upload,
  X,
} from 'lucide-react';
import { ManualSeedModal } from '../components/PlayoffControlsModal';
import { ScoringConsole } from '../components/ScoringConsole';
import { computePlayoffSeeds } from '../domain/playoff';
import { stageLabel } from '../domain/scheduling';
import type {
  EarlyReason,
  Match,
  PlayoffMatchKey,
  Team,
  TournamentState,
} from '../domain/types';
import { teamNameById, toViewMatch } from '../utils/adapters';
import { saveCustomAdminPin } from '../utils/adminPin';

interface AdminScreenProps {
  state: TournamentState;
  shareUrl?: string;
  onSetupStart: (inputs: { name?: string; players?: string[] }[]) => void;
  onReset: () => void;
  onStartMatch: (matchId: string, firstServingTeamId: string) => void;
  onPoint: (matchId: string) => void;
  onSideOut: (matchId: string) => void;
  onUndo: (matchId: string) => void;
  onSetFinalScore: (matchId: string, scoreA: number, scoreB: number) => void;
  onDeclareEarlyWinner: (matchId: string, winnerId: string, reason: EarlyReason) => void;
  onRunLottery: () => void;
  onUpdateTeam: (teamId: string, name: string, players: string[]) => void;
  onImportBackup: (rawJson: string) => { ok: boolean; error?: string };
  onAutoPlayoff: () => void;
  onManualPlayoff: (seeds: [string, string, string, string]) => void;
  onManagePlayoffMatch: (key: PlayoffMatchKey) => void;
  onSelectTeam: (teamId: string) => void;
  onLock: () => void;
  currentPin: string;
  onPinChanged: (newPin: string, lockNow: boolean) => void;
}

const EARLY_REASONS: EarlyReason[] = [
  'Walkover / Forfeit',
  'Injury / Retired',
  'Committee Decision',
];

export function AdminScreen({
  state,
  shareUrl,
  onSetupStart,
  onReset,
  onStartMatch,
  onPoint,
  onSideOut,
  onUndo,
  onSetFinalScore,
  onDeclareEarlyWinner,
  onRunLottery,
  onUpdateTeam,
  onImportBackup,
  onAutoPlayoff,
  onManualPlayoff,
  onManagePlayoffMatch,
  onSelectTeam,
  onLock,
  currentPin,
  onPinChanged,
}: AdminScreenProps) {
  const [teamDrafts, setTeamDrafts] = useState(
    Array.from({ length: 5 }, (_, i) => ({
      name: '',
      players: '',
      placeholder: `Team ${i + 1}`,
    })),
  );
  const [bulkMode, setBulkMode] = useState(false);
  const [bulkText, setBulkText] = useState('');
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [showSwitchSheet, setShowSwitchSheet] = useState(false);
  const [showManualSeeds, setShowManualSeeds] = useState(false);
  const [showChangePin, setShowChangePin] = useState(false);
  const [pinCurrentInput, setPinCurrentInput] = useState('');
  const [pinNewInput, setPinNewInput] = useState('');
  const [pinConfirmInput, setPinConfirmInput] = useState('');
  const [pinLockAfterSave, setPinLockAfterSave] = useState(true);
  const [pinError, setPinError] = useState<string | null>(null);
  const [pinSuccess, setPinSuccess] = useState<string | null>(null);
  const [shareCopied, setShareCopied] = useState(false);
  const [pendingStartMatch, setPendingStartMatch] = useState<Match | null>(null);
  const [backupNotice, setBackupNotice] = useState<{ type: 'ok' | 'error'; text: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [editingTeam, setEditingTeam] = useState<Team | null>(null);
  const [editName, setEditName] = useState('');
  const [editPlayer1, setEditPlayer1] = useState('');
  const [editPlayer2, setEditPlayer2] = useState('');
  const [moreMatch, setMoreMatch] = useState<Match | null>(null);
  const [directA, setDirectA] = useState('15');
  const [directB, setDirectB] = useState('10');
  const [directError, setDirectError] = useState<string | null>(null);
  const [earlyReason, setEarlyReason] = useState<EarlyReason>('Walkover / Forfeit');

  const liveMatch = state.matches.find((m) => m.status === 'live') ?? null;
  const scheduledMatches = state.matches.filter((m) => m.status === 'scheduled');
  const nextScheduled = scheduledMatches[0] ?? null;

  const handleExportBackup = () => {
    try {
      const json = JSON.stringify(state, null, 2);
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const stamp = new Date().toISOString().slice(0, 10);
      a.href = url;
      a.download = `smashz-backup-${stamp}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setBackupNotice({ type: 'ok', text: 'Backup exported as JSON.' });
    } catch {
      setBackupNotice({ type: 'error', text: 'Could not export backup.' });
    }
  };

  const handleImportFile = (file: File | null) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = onImportBackup(String(reader.result ?? ''));
      if (result.ok) {
        setBackupNotice({ type: 'ok', text: 'Backup restored successfully.' });
      } else {
        setBackupNotice({ type: 'error', text: result.error ?? 'Import failed.' });
      }
    };
    reader.onerror = () => {
      setBackupNotice({ type: 'error', text: 'Could not read selected file.' });
    };
    reader.readAsText(file);
  };

  const handleGenerateRound1 = () => {
    if (bulkMode) {
      const lines = bulkText
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean);
      const inputs = Array.from({ length: 5 }, (_, i) => ({
        name: lines[i] ?? '',
        players: [],
      }));
      onSetupStart(inputs);
      return;
    }

    onSetupStart(
      teamDrafts.map((d) => ({
        name: d.name,
        players: d.players
          .split(',')
          .map((p) => p.trim())
          .filter(Boolean),
      })),
    );
  };

  const handleDirectSave = () => {
    if (!moreMatch) return;
    try {
      setDirectError(null);
      onSetFinalScore(moreMatch.id, Number(directA), Number(directB));
      setMoreMatch(null);
    } catch (err) {
      setDirectError(err instanceof Error ? err.message : 'Invalid score.');
    }
  };

  if (state.config.currentStage === 'setup') {
    return (
      <div className="space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">
              Committee Setup
            </p>
            <h1 className="font-display font-extrabold text-[32px] leading-[1.05] uppercase text-ink mt-1">
              Start New Tournament
            </h1>
            <p className="text-[15px] text-muted mt-1">
              Enter 5 teams. Blank entries default to Team 1–5 and Player 1A–5A.
            </p>
          </div>
          <button
            type="button"
            onClick={onLock}
            className="min-h-[44px] px-3 rounded-btn border border-line bg-surface text-[13px] font-semibold text-ink inline-flex items-center gap-1.5 shrink-0 active:bg-line/50"
          >
            <Lock className="w-4 h-4" />
            Lock Admin
          </button>
        </div>

        <div
          role="tablist"
          aria-label="Team entry mode"
          className="grid grid-cols-2 p-1 rounded-btn bg-surface border border-line"
        >
          <button
            type="button"
            role="tab"
            aria-selected={!bulkMode}
            onClick={() => setBulkMode(false)}
            className={`min-h-[44px] rounded-[9px] text-[14px] font-semibold transition-colors ${
              !bulkMode ? 'bg-bg text-ink border border-line' : 'text-muted'
            }`}
          >
            Single Add
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={bulkMode}
            onClick={() => setBulkMode(true)}
            className={`min-h-[44px] rounded-[9px] text-[14px] font-semibold transition-colors ${
              bulkMode ? 'bg-bg text-ink border border-line' : 'text-muted'
            }`}
          >
            Bulk Paste
          </button>
        </div>

        {bulkMode ? (
          <div className="space-y-2">
            <label
              htmlFor="bulk-teams"
              className="block text-[11px] font-semibold uppercase tracking-[0.08em] text-muted"
            >
              Paste up to 5 team names (one per line)
            </label>
            <textarea
              id="bulk-teams"
              rows={6}
              value={bulkText}
              onChange={(e) => setBulkText(e.target.value)}
              placeholder={'Shuttle Kings\nNet Ninjas\nDrop Shotters\nClear & Smash\nBaseline Crew'}
              className="w-full rounded-card border border-line bg-surface p-3.5 text-[15px] text-ink placeholder:text-muted/70 focus:outline-none focus:border-emerald-brand"
            />
          </div>
        ) : (
          <div className="space-y-3">
            {teamDrafts.map((draft, idx) => (
              <div
                key={idx}
                className="rounded-card border border-line bg-surface p-3.5 space-y-2.5"
              >
                <div className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">
                  Team {idx + 1}
                </div>
                <input
                  type="text"
                  value={draft.name}
                  onChange={(e) => {
                    const val = e.target.value;
                    setTeamDrafts((prev) =>
                      prev.map((d, i) => (i === idx ? { ...d, name: val } : d)),
                    );
                  }}
                  placeholder={draft.placeholder}
                  className="w-full min-h-[48px] rounded-btn border border-line bg-bg px-3.5 text-[15px] font-medium text-ink placeholder:text-muted/70 focus:outline-none focus:border-emerald-brand"
                />
                <input
                  type="text"
                  value={draft.players}
                  onChange={(e) => {
                    const val = e.target.value;
                    setTeamDrafts((prev) =>
                      prev.map((d, i) => (i === idx ? { ...d, players: val } : d)),
                    );
                  }}
                  placeholder={`Optional players (e.g. Player ${idx + 1}A, Player ${idx + 1}B)`}
                  className="w-full min-h-[44px] rounded-btn border border-line bg-bg px-3.5 text-[14px] text-ink placeholder:text-muted/70 focus:outline-none focus:border-emerald-brand"
                />
              </div>
            ))}
          </div>
        )}

        <button
          type="button"
          onClick={handleGenerateRound1}
          className="w-full h-[56px] rounded-btn bg-emerald-brand text-bg font-display font-extrabold text-[22px] uppercase tracking-[0.02em] active:opacity-90"
        >
          Generate Round 1 Schedule
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">
            Committee Console
          </p>
          <h1 className="font-display font-extrabold text-[32px] leading-[1.05] uppercase text-ink mt-0.5">
            Admin
          </h1>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onLock}
            className="min-h-[44px] px-3 rounded-btn border border-line bg-surface text-[13px] font-semibold text-ink inline-flex items-center gap-1.5 active:bg-line/50"
          >
            <Lock className="w-4 h-4" />
            Lock Admin
          </button>
          <button
            type="button"
            onClick={() => setShowResetConfirm(true)}
            className="min-h-[44px] px-3 rounded-btn border border-line bg-surface text-[13px] font-semibold text-red-brand inline-flex items-center gap-1.5 active:bg-red-soft"
          >
            <Trash2 className="w-4 h-4" />
            Reset
          </button>
        </div>
      </div>

      {/* Digital Lottery Alert */}
      {state.config.currentStage === 'lottery_playin' && !state.lotteryPairing && (
        <div className="rounded-card border border-amber-brand bg-amber-soft p-4 space-y-3">
          <div className="text-[12px] font-bold uppercase tracking-[0.06em] text-amber-brand">
            All 5 Teams Tied on Points
          </div>
          <p className="text-[14px] text-ink">
            Run the Digital Lottery Knockout to randomly pair 2 teams for a play-in
            match. The other 3 teams receive byes into Round 2.
          </p>
          <button
            type="button"
            onClick={onRunLottery}
            className="w-full h-[56px] rounded-btn bg-ink text-bg font-display font-bold text-[20px] uppercase inline-flex items-center justify-center gap-2 active:opacity-90"
          >
            <Shuffle className="w-5 h-5" />
            Run Digital Lottery
          </button>
        </div>
      )}

      {/* Active Live Scoring Console */}
      {liveMatch ? (
        <div className="space-y-2.5">
          <ScoringConsole
            match={toViewMatch(liveMatch, state.teams)}
            onPoint={() => onPoint(liveMatch.id)}
            onSideOut={() => onSideOut(liveMatch.id)}
            onUndo={() => onUndo(liveMatch.id)}
            onMore={() => {
              setDirectA(String(liveMatch.scoreA || 15));
              setDirectB(String(liveMatch.scoreB || 10));
              setDirectError(null);
              setMoreMatch(liveMatch);
            }}
            onSelectTeam={onSelectTeam}
          />
          {scheduledMatches.length > 0 && (
            <button
              type="button"
              onClick={() => setShowSwitchSheet(true)}
              className="w-full h-[56px] rounded-btn border border-line bg-surface text-ink font-semibold text-[15px] inline-flex items-center justify-center gap-2 active:bg-line/60"
            >
              <ListChecks className="w-4 h-4" />
              Select / Switch Match ({scheduledMatches.length} waiting)
            </button>
          )}
        </div>
      ) : nextScheduled ? (
        <div className="rounded-card border border-line bg-surface p-4 space-y-3">
          <div className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">
            Ready to Start • {stageLabel(nextScheduled.stage, nextScheduled.matchOrder)}
          </div>
          <div className="font-display font-extrabold text-[26px] leading-tight text-ink">
            {teamNameById(state.teams, nextScheduled.teamAId)} vs{' '}
            {teamNameById(state.teams, nextScheduled.teamBId)}
          </div>
          <p className="text-[13px] text-muted">
            {nextScheduled.scoreA > 0 || nextScheduled.scoreB > 0
              ? `Paused at ${nextScheduled.scoreA}–${nextScheduled.scoreB}. Resume when ready:`
              : 'Pick which team serves first:'}
          </p>
          <div className="grid grid-cols-1 gap-2">
            {nextScheduled.scoreA > 0 || nextScheduled.scoreB > 0 ? (
              <button
                type="button"
                onClick={() => onStartMatch(nextScheduled.id, nextScheduled.servingTeamId)}
                className="w-full h-[56px] rounded-btn bg-emerald-brand text-bg font-display font-bold text-[20px] uppercase active:opacity-90"
              >
                Resume Match {nextScheduled.matchOrder}
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => onStartMatch(nextScheduled.id, nextScheduled.teamAId)}
                  className="w-full h-[56px] rounded-btn bg-emerald-brand text-bg font-display font-bold text-[20px] uppercase active:opacity-90"
                >
                  {teamNameById(state.teams, nextScheduled.teamAId)} Serves First
                </button>
                <button
                  type="button"
                  onClick={() => onStartMatch(nextScheduled.id, nextScheduled.teamBId)}
                  className="w-full h-[56px] rounded-btn bg-ink text-bg font-display font-bold text-[20px] uppercase active:opacity-90"
                >
                  {teamNameById(state.teams, nextScheduled.teamBId)} Serves First
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => setShowSwitchSheet(true)}
              className="w-full h-[56px] rounded-btn border border-line bg-bg text-ink font-semibold text-[15px] inline-flex items-center justify-center gap-2 active:bg-surface"
            >
              <ListChecks className="w-4 h-4" />
              Select / Switch Match ({scheduledMatches.length})
            </button>
            <button
              type="button"
              onClick={() => {
                setDirectA('15');
                setDirectB('10');
                setDirectError(null);
                setMoreMatch(nextScheduled);
              }}
              className="w-full h-[56px] rounded-btn border border-line bg-bg text-ink font-semibold text-[15px] active:bg-surface"
            >
              Direct Score / Declare Winner
            </button>
          </div>
        </div>
      ) : (
        <div className="rounded-card border border-line bg-surface p-5 text-center space-y-2">
          <p className="font-display font-extrabold text-[24px] uppercase text-ink">
            Tournament Completed
          </p>
          <p className="text-[14px] text-muted">
            All matches are finished. You can reset and start a fresh tournament anytime.
          </p>
        </div>
      )}

      {/* Edit Team / Players */}
      <div className="space-y-2.5 pt-2 border-t border-line">
        <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">
          Edit Team / Players
        </p>
        <div className="divide-y divide-line border-t border-b border-line">
          {state.teams.map((team) => (
            <div key={team.id} className="py-2.5 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[15px] font-semibold text-ink truncate">{team.name}</p>
                <p className="text-[12px] text-muted truncate">
                  {team.players.join(' • ') || 'No players listed'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEditingTeam(team);
                  setEditName(team.name);
                  setEditPlayer1(team.players[0] ?? '');
                  setEditPlayer2(team.players[1] ?? '');
                }}
                className="min-h-[44px] px-3 rounded-btn border border-line bg-surface text-[13px] font-semibold text-ink inline-flex items-center gap-1.5 shrink-0 active:bg-line/50"
              >
                <Pencil className="w-3.5 h-3.5" />
                Edit
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Edit Team Modal */}
      {editingTeam && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center"
          role="dialog"
          aria-modal="true"
        >
          <div
            className="absolute inset-0 bg-ink/45"
            onClick={() => setEditingTeam(null)}
          />
          <div className="relative w-full max-w-lg bg-bg rounded-t-card border-t border-line p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display font-extrabold text-[26px] uppercase text-ink">
                Edit Team / Players
              </h2>
              <button
                type="button"
                onClick={() => setEditingTeam(null)}
                aria-label="Close edit team"
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-btn text-muted hover:text-ink"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3">
              <label className="block space-y-1">
                <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">
                  Display Team Name
                </span>
                <input
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full min-h-[48px] rounded-btn border border-line bg-surface px-3.5 text-[15px] font-medium text-ink focus:outline-none focus:border-emerald-brand"
                />
              </label>

              <div className="grid grid-cols-2 gap-2.5">
                <label className="block space-y-1">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">
                    Player 1
                  </span>
                  <input
                    type="text"
                    value={editPlayer1}
                    onChange={(e) => {
                      const v = e.target.value;
                      setEditPlayer1(v);
                    }}
                    className="w-full min-h-[48px] rounded-btn border border-line bg-surface px-3 text-[15px] text-ink focus:outline-none focus:border-emerald-brand"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">
                    Partner
                  </span>
                  <input
                    type="text"
                    value={editPlayer2}
                    onChange={(e) => {
                      const v = e.target.value;
                      setEditPlayer2(v);
                    }}
                    className="w-full min-h-[48px] rounded-btn border border-line bg-surface px-3 text-[15px] text-ink focus:outline-none focus:border-emerald-brand"
                  />
                </label>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setEditingTeam(null)}
                className="h-[56px] rounded-btn border border-line bg-surface font-semibold text-ink"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const p1 = editPlayer1.trim();
                  const p2 = editPlayer2.trim();
                  const combined = [p1, p2].filter(Boolean);
                  const autoName =
                    editName.trim() !== editingTeam.name
                      ? editName.trim()
                      : combined.length >= 2
                      ? `${combined[0]} & ${combined[1]}`
                      : combined[0] || editingTeam.name;
                  onUpdateTeam(editingTeam.id, autoName, combined);
                  setEditingTeam(null);
                }}
                className="h-[56px] rounded-btn bg-emerald-brand text-bg font-semibold"
              >
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Share Link & Page Playoff Bracket Controls */}
      <div className="space-y-3 pt-2 border-t border-line">
        {shareUrl && (
          <button
            type="button"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(shareUrl);
                setShareCopied(true);
                window.setTimeout(() => setShareCopied(false), 2000);
              } catch {
                // Clipboard unavailable
              }
            }}
            className="w-full h-[52px] rounded-btn border border-line bg-surface text-ink font-semibold text-[14px] inline-flex items-center justify-center gap-2 active:bg-line/60"
          >
            <Link2 className="w-4 h-4 text-emerald-brand" />
            {shareCopied ? 'Share Link Copied!' : 'Copy Share Link (Spectator View)'}
          </button>
        )}

        {state.teams.length >= 4 && (
          <div className="rounded-card border border-line bg-surface p-3.5 space-y-2.5">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">
              <Trophy className="w-3.5 h-3.5 text-emerald-brand" />
              Round 2 • 4-Team Page Playoff
            </div>
            <div className="grid grid-cols-1 gap-2">
              <button
                type="button"
                onClick={onAutoPlayoff}
                className="w-full h-[48px] rounded-btn bg-ink text-bg text-[14px] font-semibold active:opacity-90"
              >
                Auto-Generate Playoff Bracket
              </button>
              <button
                type="button"
                onClick={() => setShowManualSeeds(true)}
                className="w-full h-[48px] rounded-btn border border-line bg-bg text-ink text-[14px] font-semibold active:bg-surface"
              >
                Manual Seed Override
              </button>
            </div>
            {state.playoffBracket && (
              <div className="grid grid-cols-2 gap-2 pt-1">
                {(['Q1', 'E', 'Q2', 'F'] as PlayoffMatchKey[]).map((key) => {
                  const pm = state.playoffBracket!.matches[key];
                  return (
                    <button
                      key={key}
                      type="button"
                      disabled={pm.status === 'locked'}
                      onClick={() => onManagePlayoffMatch(key)}
                      className={`min-h-[44px] rounded-btn border text-[12px] font-bold uppercase px-2 ${
                        pm.status === 'locked'
                          ? 'border-dashed border-line bg-bg text-muted cursor-not-allowed'
                          : 'border-emerald-brand/40 bg-emerald-soft text-emerald-brand active:opacity-90'
                      }`}
                    >
                      {key}: {pm.status === 'locked' ? 'Locked' : pm.status}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Backup & Restore (Local Phone Safety) */}
      <div className="space-y-2.5 pt-2 border-t border-line">
        <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">
          Backup & Restore (JSON)
        </p>
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={handleExportBackup}
            className="h-[56px] rounded-btn border border-line bg-surface text-ink font-semibold text-[14px] inline-flex items-center justify-center gap-2 active:bg-line/60"
          >
            <Download className="w-4 h-4" />
            Export Backup
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="h-[56px] rounded-btn border border-line bg-surface text-ink font-semibold text-[14px] inline-flex items-center justify-center gap-2 active:bg-line/60"
          >
            <Upload className="w-4 h-4" />
            Import Backup
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => {
              handleImportFile(e.target.files?.[0] ?? null);
              e.target.value = '';
            }}
          />
        </div>
        {backupNotice && (
          <p
            role="status"
            className={`text-[13px] font-medium ${
              backupNotice.type === 'ok' ? 'text-emerald-brand' : 'text-red-brand'
            }`}
          >
            {backupNotice.text}
          </p>
        )}
      </div>

      {/* Admin Security / Change PIN */}
      <div className="space-y-2.5 pt-2 border-t border-line">
        <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">
          Committee Security
        </p>
        <button
          type="button"
          onClick={() => {
            setPinCurrentInput('');
            setPinNewInput('');
            setPinConfirmInput('');
            setPinError(null);
            setPinSuccess(null);
            setPinLockAfterSave(true);
            setShowChangePin(true);
          }}
          className="w-full h-[52px] rounded-btn border border-line bg-surface text-ink font-semibold text-[14px] inline-flex items-center justify-center gap-2 active:bg-line/60"
        >
          <KeyRound className="w-4 h-4 text-muted" />
          Change Admin PIN
        </button>
        {pinSuccess && (
          <p role="status" className="text-[13px] font-semibold text-emerald-brand">
            {pinSuccess}
          </p>
        )}
      </div>

      {/* Change Admin PIN Modal */}
      {showChangePin && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center"
          role="dialog"
          aria-modal="true"
          aria-label="Change Admin PIN"
        >
          <div
            className="absolute inset-0 bg-ink/45"
            onClick={() => setShowChangePin(false)}
          />
          <div className="relative w-full max-w-lg bg-bg rounded-t-card border-t border-line p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display font-extrabold text-[26px] uppercase text-ink">
                Change Admin PIN
              </h2>
              <button
                type="button"
                onClick={() => setShowChangePin(false)}
                aria-label="Close change PIN modal"
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-btn text-muted hover:text-ink"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3">
              <label className="block space-y-1">
                <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">
                  Current PIN
                </span>
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  value={pinCurrentInput}
                  onChange={(e) => {
                    setPinError(null);
                    setPinCurrentInput(e.target.value.replace(/\D/g, '').slice(0, 4));
                  }}
                  placeholder="••••"
                  className="w-full h-[48px] rounded-btn border border-line bg-surface px-3.5 font-display font-bold text-[22px] tracking-[0.25em] text-ink focus:outline-none focus:border-emerald-brand"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">
                  New PIN (4 digits)
                </span>
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  value={pinNewInput}
                  onChange={(e) => {
                    setPinError(null);
                    setPinNewInput(e.target.value.replace(/\D/g, '').slice(0, 4));
                  }}
                  placeholder="••••"
                  className="w-full h-[48px] rounded-btn border border-line bg-surface px-3.5 font-display font-bold text-[22px] tracking-[0.25em] text-ink focus:outline-none focus:border-emerald-brand"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">
                  Confirm New PIN
                </span>
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  value={pinConfirmInput}
                  onChange={(e) => {
                    setPinError(null);
                    setPinConfirmInput(e.target.value.replace(/\D/g, '').slice(0, 4));
                  }}
                  placeholder="••••"
                  className="w-full h-[48px] rounded-btn border border-line bg-surface px-3.5 font-display font-bold text-[22px] tracking-[0.25em] text-ink focus:outline-none focus:border-emerald-brand"
                />
              </label>

              <label className="flex items-center gap-2.5 text-[13px] font-medium text-ink cursor-pointer select-none pt-1">
                <input
                  type="checkbox"
                  checked={pinLockAfterSave}
                  onChange={(e) => setPinLockAfterSave(e.target.checked)}
                  className="w-4 h-4 accent-emerald-brand"
                />
                Lock Admin immediately after saving
              </label>
            </div>

            {pinError && (
              <p role="alert" className="text-[13px] font-semibold text-red-brand">
                {pinError}
              </p>
            )}

            <p className="text-[12px] text-muted">
              Currently saved on this device only. Cloud sync (coming next) will apply this PIN across all devices.
            </p>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setShowChangePin(false)}
                className="h-[56px] rounded-btn border border-line bg-surface font-semibold text-ink"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  if (pinCurrentInput !== currentPin) {
                    setPinError('Current PIN is incorrect.');
                    return;
                  }
                  if (!/^\d{4}$/.test(pinNewInput)) {
                    setPinError('New PIN must be exactly 4 digits.');
                    return;
                  }
                  if (pinNewInput !== pinConfirmInput) {
                    setPinError('New PIN and confirmation do not match.');
                    return;
                  }
                  try {
                    saveCustomAdminPin(pinNewInput);
                    setPinError(null);
                    setPinSuccess('Admin PIN updated');
                    setShowChangePin(false);
                    onPinChanged(pinNewInput, pinLockAfterSave);
                  } catch (err) {
                    setPinError(err instanceof Error ? err.message : 'Failed to save PIN.');
                  }
                }}
                className="h-[56px] rounded-btn bg-emerald-brand text-bg font-semibold"
              >
                {pinLockAfterSave ? 'Save & Lock Admin' : 'Save PIN'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Select / Switch Match Sheet */}
      {showSwitchSheet && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center"
          role="dialog"
          aria-modal="true"
        >
          <div
            className="absolute inset-0 bg-ink/45"
            onClick={() => setShowSwitchSheet(false)}
          />
          <div className="relative w-full max-w-lg bg-bg rounded-t-card border-t border-line p-5 space-y-3 max-h-[80vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h2 className="font-display font-extrabold text-[26px] uppercase text-ink">
                Select / Switch Match
              </h2>
              <button
                type="button"
                onClick={() => setShowSwitchSheet(false)}
                aria-label="Close match picker"
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-btn text-muted hover:text-ink"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-[13px] text-muted">
              Start any unplayed match in any order. Fixed opponents stay unchanged.
            </p>
            <div className="divide-y divide-line border-t border-b border-line">
              {scheduledMatches.map((m) => {
                const paused = m.scoreA > 0 || m.scoreB > 0;
                return (
                  <div key={m.id} className="py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">
                        {stageLabel(m.stage, m.matchOrder)}
                        {paused ? ` • Paused ${m.scoreA}–${m.scoreB}` : ''}
                      </div>
                      <div className="text-[15px] font-semibold text-ink truncate">
                        {teamNameById(state.teams, m.teamAId)} vs{' '}
                        {teamNameById(state.teams, m.teamBId)}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setShowSwitchSheet(false);
                        setPendingStartMatch(m);
                      }}
                      className="min-h-[44px] px-3 rounded-btn bg-emerald-brand text-bg text-[12px] font-bold uppercase shrink-0 active:opacity-90"
                    >
                      {paused ? 'Resume' : 'Start Now'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Confirm Start / Switch Match Sheet */}
      {pendingStartMatch && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center"
          role="dialog"
          aria-modal="true"
        >
          <div
            className="absolute inset-0 bg-ink/45"
            onClick={() => setPendingStartMatch(null)}
          />
          <div className="relative w-full max-w-lg bg-bg rounded-t-card border-t border-line p-5 space-y-4">
            <h2 className="font-display font-extrabold text-[26px] uppercase text-ink">
              {liveMatch ? 'Switch Live Match?' : `Start Match ${pendingStartMatch.matchOrder}?`}
            </h2>
            {liveMatch && (
              <p className="text-[14px] text-amber-brand font-medium">
                Match {liveMatch.matchOrder} ({teamNameById(state.teams, liveMatch.teamAId)}{' '}
                {liveMatch.scoreA}–{liveMatch.scoreB}{' '}
                {teamNameById(state.teams, liveMatch.teamBId)}) is currently Live. Switching
                will pause it and preserve its score.
              </p>
            )}
            <div className="grid grid-cols-1 gap-2">
              {pendingStartMatch.scoreA > 0 || pendingStartMatch.scoreB > 0 ? (
                <button
                  type="button"
                  onClick={() => {
                    onStartMatch(pendingStartMatch.id, pendingStartMatch.servingTeamId);
                    setPendingStartMatch(null);
                  }}
                  className="h-[56px] rounded-btn bg-emerald-brand text-bg font-display font-bold text-[20px] uppercase"
                >
                  Resume Match {pendingStartMatch.matchOrder}
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      onStartMatch(pendingStartMatch.id, pendingStartMatch.teamAId);
                      setPendingStartMatch(null);
                    }}
                    className="h-[56px] rounded-btn bg-emerald-brand text-bg font-display font-bold text-[20px] uppercase"
                  >
                    {teamNameById(state.teams, pendingStartMatch.teamAId)} Serves First
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onStartMatch(pendingStartMatch.id, pendingStartMatch.teamBId);
                      setPendingStartMatch(null);
                    }}
                    className="h-[56px] rounded-btn bg-ink text-bg font-display font-bold text-[20px] uppercase"
                  >
                    {teamNameById(state.teams, pendingStartMatch.teamBId)} Serves First
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => setPendingStartMatch(null)}
                className="h-[56px] rounded-btn border border-line bg-surface font-semibold text-ink"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {showManualSeeds && (
        <ManualSeedModal
          teams={state.teams}
          existingBracket={state.playoffBracket}
          initialSeeds={
            state.playoffBracket?.seeds ??
            computePlayoffSeeds(state.teams, state.matches, state.config.pointsPerWin)
          }
          onClose={() => setShowManualSeeds(false)}
          onGenerate={onManualPlayoff}
        />
      )}

      {/* Reset confirmation sheet */}
      {showResetConfirm && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center"
          role="dialog"
          aria-modal="true"
        >
          <div
            className="absolute inset-0 bg-ink/45"
            onClick={() => setShowResetConfirm(false)}
          />
          <div className="relative w-full max-w-lg bg-bg rounded-t-card border-t border-line p-5 space-y-4">
            <h2 className="font-display font-extrabold text-[26px] uppercase text-ink">
              Reset / Archive Tournament?
            </h2>
            <p className="text-[14px] text-muted">
              This clears the active tournament so you can start a fresh one with 5 new
              teams.
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setShowResetConfirm(false)}
                className="h-[56px] rounded-btn border border-line bg-surface font-semibold text-ink"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowResetConfirm(false);
                  onReset();
                }}
                className="h-[56px] rounded-btn bg-red-brand text-bg font-semibold"
              >
                Reset Now
              </button>
            </div>
          </div>
        </div>
      )}

      {/* More Options Sheet (Direct Score / Early Winner) */}
      {moreMatch && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center"
          role="dialog"
          aria-modal="true"
        >
          <div
            className="absolute inset-0 bg-ink/45"
            onClick={() => setMoreMatch(null)}
          />
          <div className="relative w-full max-w-lg bg-bg rounded-t-card border-t border-line p-5 space-y-5 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h2 className="font-display font-extrabold text-[26px] uppercase text-ink">
                Match Overrides
              </h2>
              <button
                type="button"
                onClick={() => setMoreMatch(null)}
                aria-label="Close overrides"
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-btn text-muted hover:text-ink"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2.5">
              <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">
                Direct Final Score (Winner must be 15)
              </p>
              <div className="grid grid-cols-2 gap-2.5">
                <label className="space-y-1">
                  <span className="text-[13px] font-medium text-ink truncate block">
                    {teamNameById(state.teams, moreMatch.teamAId)}
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={15}
                    value={directA}
                    onChange={(e) => setDirectA(e.target.value)}
                    className="w-full h-[52px] rounded-btn border border-line bg-surface px-3 font-display font-bold text-[22px] text-ink tabular-nums"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[13px] font-medium text-ink truncate block">
                    {teamNameById(state.teams, moreMatch.teamBId)}
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={15}
                    value={directB}
                    onChange={(e) => setDirectB(e.target.value)}
                    className="w-full h-[52px] rounded-btn border border-line bg-surface px-3 font-display font-bold text-[22px] text-ink tabular-nums"
                  />
                </label>
              </div>
              {directError && (
                <p className="text-[13px] font-medium text-red-brand">{directError}</p>
              )}
              <button
                type="button"
                onClick={handleDirectSave}
                className="w-full h-[56px] rounded-btn bg-emerald-brand text-bg font-semibold text-[15px]"
              >
                Save Final Score
              </button>
            </div>

            <div className="border-t border-line pt-4 space-y-2.5">
              <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">
                Declare Winner Early
              </p>
              <select
                value={earlyReason}
                onChange={(e) => setEarlyReason(e.target.value as EarlyReason)}
                className="w-full h-[48px] rounded-btn border border-line bg-surface px-3 text-[15px] text-ink"
              >
                {EARLY_REASONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    onDeclareEarlyWinner(moreMatch.id, moreMatch.teamAId, earlyReason);
                    setMoreMatch(null);
                  }}
                  className="h-[56px] rounded-btn border border-red-brand text-red-brand font-semibold text-[14px] px-2 truncate"
                >
                  Win: {teamNameById(state.teams, moreMatch.teamAId)}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onDeclareEarlyWinner(moreMatch.id, moreMatch.teamBId, earlyReason);
                    setMoreMatch(null);
                  }}
                  className="h-[56px] rounded-btn border border-red-brand text-red-brand font-semibold text-[14px] px-2 truncate"
                >
                  Win: {teamNameById(state.teams, moreMatch.teamBId)}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
