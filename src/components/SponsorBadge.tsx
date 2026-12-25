import { useEffect, useState } from 'react';
import type { SponsorInfo } from '../domain/types';

interface SponsorBadgeProps {
  sponsor?: SponsorInfo;
  variant?: 'light' | 'dark';
  compact?: boolean;
}

export function SponsorBadge({
  sponsor,
  variant = 'light',
  compact = false,
}: SponsorBadgeProps) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [sponsor?.logoUrl]);

  if (!sponsor) return null;

  return (
    <div
      className={`inline-flex items-center gap-2 rounded-pill border px-2.5 ${
        compact ? 'py-1' : 'py-1.5'
      } ${
        variant === 'dark'
          ? 'bg-bg border-bg/20 text-ink'
          : 'bg-bg border-line text-ink'
      }`}
    >
      <span className="text-[10px] font-semibold uppercase tracking-[0.08em] leading-none text-muted whitespace-nowrap">
        {sponsor.label}
      </span>
      {sponsor.logoUrl && !imgFailed ? (
        <img
          src={sponsor.logoUrl}
          alt={sponsor.name}
          onError={() => setImgFailed(true)}
          className="h-4 w-auto object-contain block rounded-sm"
        />
      ) : (
        <span className="font-display font-extrabold text-[14px] leading-none uppercase text-ink tracking-tight">
          {sponsor.name}
        </span>
      )}
    </div>
  );
}
