import { useState } from 'react';
import { X } from 'lucide-react';
import { hasAnyPlayoffScores } from '../domain/playoff';
import type { PlayoffBracket, Team } from '../domain/types';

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
