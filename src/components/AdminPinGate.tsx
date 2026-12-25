import { useState } from 'react';
import { Delete, Lock } from 'lucide-react';

interface AdminPinGateProps {
  expectedPin: string;
  onUnlock: () => void;
}

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

export function AdminPinGate({ expectedPin, onUnlock }: AdminPinGateProps) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleDigit = (digit: string) => {
    if (pin.length >= 4) return;
    setError(null);
    const next = pin + digit;
    setPin(next);

    if (next.length === 4) {
      if (next === expectedPin) {
        onUnlock();
      } else {
        setError('Incorrect PIN');
        setPin('');
      }
    }
  };

  const handleBackspace = () => {
    setError(null);
    setPin((prev) => prev.slice(0, -1));
  };

  const handleClear = () => {
    setError(null);
    setPin('');
  };

  return (
    <div className="space-y-6 pt-2">
      <div className="text-center space-y-2">
        <div className="w-12 h-12 rounded-full bg-surface border border-line text-ink mx-auto flex items-center justify-center">
          <Lock className="w-5 h-5" />
        </div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">
          Committee Access
        </p>
        <h1 className="font-display font-extrabold text-[32px] leading-[1.05] uppercase text-ink">
          Enter 4-Digit PIN
        </h1>
        <p className="text-[14px] text-muted">
          Unlock scoring console, team editor, and tournament controls.
        </p>
      </div>

      {/* PIN Dots */}
      <div className="space-y-2">
        <div
          className="flex items-center justify-center gap-4"
          aria-label={`${pin.length} of 4 digits entered`}
        >
          {[0, 1, 2, 3].map((idx) => {
            const filled = idx < pin.length;
            return (
              <span
                key={idx}
                className={`w-4 h-4 rounded-full border-2 transition-colors ${
                  error
                    ? 'border-red-brand bg-bg'
                    : filled
                    ? 'border-emerald-brand bg-emerald-brand'
                    : 'border-line bg-surface'
                }`}
              />
            );
          })}
        </div>

        <div className="h-5 text-center">
          {error && (
            <p role="alert" className="text-[13px] font-semibold text-red-brand">
              {error}
            </p>
          )}
        </div>
      </div>

      {/* Touch PIN Pad */}
      <div className="max-w-[280px] mx-auto grid grid-cols-3 gap-3">
        {KEYS.map((digit) => (
          <button
            key={digit}
            type="button"
            onClick={() => handleDigit(digit)}
            className="h-[64px] rounded-btn border border-line bg-surface font-display font-bold text-[28px] text-ink tabular-nums flex items-center justify-center active:bg-line/70 transition-colors"
          >
            {digit}
          </button>
        ))}

        <button
          type="button"
          onClick={handleClear}
          className="h-[64px] rounded-btn border border-line bg-bg text-[13px] font-semibold uppercase tracking-[0.06em] text-muted flex items-center justify-center active:bg-surface transition-colors"
        >
          Clear
        </button>

        <button
          type="button"
          onClick={() => handleDigit('0')}
          className="h-[64px] rounded-btn border border-line bg-surface font-display font-bold text-[28px] text-ink tabular-nums flex items-center justify-center active:bg-line/70 transition-colors"
        >
          0
        </button>

        <button
          type="button"
          onClick={handleBackspace}
          aria-label="Delete last digit"
          className="h-[64px] rounded-btn border border-line bg-bg text-ink flex items-center justify-center active:bg-surface transition-colors"
        >
          <Delete className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
}
