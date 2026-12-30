import { useState } from 'react';
import { X } from 'lucide-react';
import { getPlayoffGameScore, hasAnyPlayoffScores, PLAYOFF_TARGET_POINTS } from '../domain/playoff';
import type {
  PlayoffBracket,
  PlayoffMatchKey,
  PlayoffSetScore,
  Team,
} from '../domain/types';
import { teamNameById } from '../utils/adapters';

interface ManualSeedModalProps {
  teams: Team[];
  existingBracket?: PlayoffBracket | null;
  initialSeeds: string[];
  onClose: () => void;
  onGenerate: (seeds: [string, string, string, string]) => void;
}

export function ManualSeedModal({
  teams,
  existingBracket,
  initialSeeds,
  onClose,
  onGenerate,
}: ManualSeedModalProps) {
  const fallback = teams.slice(0, 4).map((t) => t.id);
  const [seeds, setSeeds] = useState<[string, string, string, string]>([
    initialSeeds[0] ?? fallback[0] ?? '',
    initialSeeds[1] ?? fallback[1] ?? '',
    initialSeeds[2] ?? fallback[2] ?? '',
    initialSeeds[3] ?? fallback[3] ?? '',
  ]);
  const [error, setError] = useState<string | null>(null);
  const [confirmOverwrite, setConfirmOverwrite] = useState(false);

  const hasScores = hasAnyPlayoffScores(existingBracket);

  const handleSubmit = () => {
    if (new Set(seeds).size !== 4 || seeds.some((s) => !s)) {
      setError('Pick 4 different teams for Seeds #1 to #4.');
      return;
    }
    setError(null);
    if (hasScores && !confirmOverwrite) {
      setConfirmOverwrite(true);
      return;
    }
    onGenerate(seeds);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center"
      role="dialog"
      aria-modal="true"
    >
      <div className="absolute inset-0 bg-ink/45" onClick={onClose} />
      <div className="relative w-full max-w-lg bg-bg rounded-t-card border-t border-line p-5 space-y-4 max-h-[85vh] overflow-y-auto">
        <div className="flex items-center justify-between">
          <h2 className="font-display font-extrabold text-[26px] uppercase text-ink">
            Manual Seed Override
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close manual seed override"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-btn text-muted"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-[13px] text-muted">
          Seeds #1 & #2 get Double Chance (Qualifier 1). Seeds #3 & #4 get Single Chance
          (Eliminator).
        </p>

        <div className="space-y-3">
          {([0, 1, 2, 3] as const).map((idx) => (
            <label key={idx} className="block space-y-1">
              <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">
                Seed #{idx + 1} • {idx < 2 ? 'Double Chance' : 'Single Chance'}
              </span>
              <select
                value={seeds[idx]}
                onChange={(e) => {
                  const val = e.target.value;
                  setConfirmOverwrite(false);
                  setError(null);
                  setSeeds((prev) => {
                    const next = [...prev] as [string, string, string, string];
                    next[idx] = val;
                    return next;
                  });
                }}
                className="w-full h-[48px] rounded-btn border border-line bg-surface px-3 text-[15px] font-medium text-ink focus:outline-none focus:border-emerald-brand"
              >
                <option value="">Select team...</option>
                {teams.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>

        {error && <p className="text-[13px] font-semibold text-red-brand">{error}</p>}

        {confirmOverwrite && (
          <div className="rounded-btn border border-amber-brand bg-amber-soft p-3 text-[13px] text-ink font-medium">
            Existing playoff matches already have scores. Tap again to rebuild and clear
            playoff results.
          </div>
        )}

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="h-[56px] rounded-btn border border-line bg-surface font-semibold text-ink"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            className={`h-[56px] rounded-btn font-semibold text-bg ${
              confirmOverwrite ? 'bg-red-brand' : 'bg-emerald-brand'
            }`}
          >
            {confirmOverwrite ? 'Rebuild Bracket' : 'Generate Map to Final'}
          </button>
        </div>
      </div>
    </div>
  );
}

interface PlayoffMatchModalProps {
  bracket: PlayoffBracket;
  matchKey: PlayoffMatchKey;
  teams: Team[];
  onClose: () => void;
  onPoint: (key: PlayoffMatchKey, side: 'A' | 'B') => void;
  onSaveSets: (key: PlayoffMatchKey, sets: PlayoffSetScore[]) => void;
  onWalkover: (key: PlayoffMatchKey, winnerId: string) => void;
  onCancelMatch: (key: PlayoffMatchKey) => void;
}

export function PlayoffMatchModal({
  bracket,
  matchKey,
  teams,
  onClose,
  onPoint,
  onSaveSets,
  onWalkover,
  onCancelMatch,
}: PlayoffMatchModalProps) {
  const match = bracket.matches[matchKey];
  const nameA = match.teamAId ? teamNameById(teams, match.teamAId) : 'TBD';
  const nameB = match.teamBId ? teamNameById(teams, match.teamBId) : 'TBD';
  const score = getPlayoffGameScore(match);

  const [scoreAInput, setScoreAInput] = useState(String(score.a));
  const [scoreBInput, setScoreBInput] = useState(String(score.b));
  const [error, setError] = useState<string | null>(null);

  const handleSaveDirect = () => {
    try {
      setError(null);
      const a = Number(scoreAInput || 0);
      const b = Number(scoreBInput || 0);
      if (
        !Number.isInteger(a) ||
        !Number.isInteger(b) ||
        a < 0 ||
        b < 0 ||
        a > PLAYOFF_TARGET_POINTS ||
        b > PLAYOFF_TARGET_POINTS
      ) {
        setError(`Scores must be whole numbers between 0 and ${PLAYOFF_TARGET_POINTS}.`);
        return;
      }
      if (a === PLAYOFF_TARGET_POINTS && b === PLAYOFF_TARGET_POINTS) {
        setError(`Both teams cannot have ${PLAYOFF_TARGET_POINTS}.`);
        return;
      }
      onSaveSets(matchKey, [{ a, b }]);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid match score.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center"
      role="dialog"
      aria-modal="true"
    >
      <div className="absolute inset-0 bg-ink/45" onClick={onClose} />
      <div className="relative w-full max-w-lg bg-bg rounded-t-card border-t border-line p-5 space-y-4 max-h-[88vh] overflow-y-auto">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">
              Single Game to 15
            </p>
            <h2 className="font-display font-extrabold text-[26px] uppercase text-ink">
              {match.label}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close playoff scoring"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-btn text-muted"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Live score quick buttons */}
        <div className="rounded-card bg-ink text-bg p-4 space-y-3">
          <div className="grid grid-cols-2 gap-3 text-center">
            <div>
              <div className="text-[12px] font-semibold truncate text-bg/80">
                #{match.seedA} {nameA}
              </div>
              <div className="font-display font-extrabold text-[48px] leading-none tabular-nums mt-1">
                {score.a}
              </div>
            </div>
            <div>
              <div className="text-[12px] font-semibold truncate text-bg/80">
                #{match.seedB} {nameB}
              </div>
              <div className="font-display font-extrabold text-[48px] leading-none tabular-nums mt-1">
                {score.b}
              </div>
            </div>
          </div>

          {match.status !== 'completed' &&
            match.status !== 'walkover' &&
            match.status !== 'canceled' && (
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    onPoint(matchKey, 'A');
                    setScoreAInput(String(Math.min(PLAYOFF_TARGET_POINTS, score.a + 1)));
                  }}
                  className="h-[56px] rounded-btn bg-emerald-brand text-bg font-display font-bold text-[18px] uppercase truncate px-2 active:opacity-90"
                >
                  +1 {nameA}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onPoint(matchKey, 'B');
                    setScoreBInput(String(Math.min(PLAYOFF_TARGET_POINTS, score.b + 1)));
                  }}
                  className="h-[56px] rounded-btn bg-emerald-brand text-bg font-display font-bold text-[18px] uppercase truncate px-2 active:opacity-90"
                >
                  +1 {nameB}
                </button>
              </div>
            )}
        </div>

        {/* Direct final score editor */}
        <div className="space-y-2.5 border-t border-line pt-3">
          <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">
            Direct Match Score (First to 15)
          </p>
          <div className="grid grid-cols-2 gap-2.5">
            <label className="space-y-1">
              <span className="text-[12px] font-semibold text-ink truncate block">
                #{match.seedA} {nameA}
              </span>
              <input
                type="number"
                min={0}
                max={15}
                value={scoreAInput}
                onChange={(e) => {
                  setError(null);
                  setScoreAInput(e.target.value);
                }}
                aria-label={`Score ${nameA}`}
                className="w-full h-[52px] rounded-btn border border-line bg-surface px-3 font-display font-bold text-[22px] text-ink tabular-nums"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[12px] font-semibold text-ink truncate block">
                #{match.seedB} {nameB}
              </span>
              <input
                type="number"
                min={0}
                max={15}
                value={scoreBInput}
                onChange={(e) => {
                  setError(null);
                  setScoreBInput(e.target.value);
                }}
                aria-label={`Score ${nameB}`}
                className="w-full h-[52px] rounded-btn border border-line bg-surface px-3 font-display font-bold text-[22px] text-ink tabular-nums"
              />
            </label>
          </div>
          {error && <p className="text-[13px] font-semibold text-red-brand">{error}</p>}
          <button
            type="button"
            onClick={handleSaveDirect}
            className="w-full h-[52px] rounded-btn bg-ink text-bg font-semibold text-[15px]"
          >
            Save Final Score
          </button>
        </div>

        {/* Walkover & Cancel */}
        <div className="space-y-2 border-t border-line pt-3">
          <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">
            Walkover / Cancel
          </p>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                if (match.teamAId) {
                  onWalkover(matchKey, match.teamAId);
                  onClose();
                }
              }}
              className="h-[48px] rounded-btn border border-red-brand text-red-brand text-[13px] font-semibold px-2 truncate"
            >
              WO: {nameA}
            </button>
            <button
              type="button"
              onClick={() => {
                if (match.teamBId) {
                  onWalkover(matchKey, match.teamBId);
                  onClose();
                }
              }}
              className="h-[48px] rounded-btn border border-red-brand text-red-brand text-[13px] font-semibold px-2 truncate"
            >
              WO: {nameB}
            </button>
          </div>
          <button
            type="button"
            onClick={() => {
              onCancelMatch(matchKey);
              onClose();
            }}
            className="w-full h-[48px] rounded-btn border border-amber-brand bg-amber-soft text-ink text-[13px] font-semibold"
          >
            Cancel Match (Higher Seed Advances)
          </button>
        </div>
      </div>
    </div>
  );
}
