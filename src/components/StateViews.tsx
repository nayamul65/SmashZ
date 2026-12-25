import { AlertCircle, Inbox } from 'lucide-react';

export function EmptyState({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div className="rounded-card border border-dashed border-line bg-surface p-5 text-center">
      <Inbox className="w-5 h-5 text-muted mx-auto mb-2" />
      <p className="text-[15px] font-semibold text-ink">{title}</p>
      <p className="text-[13px] text-muted mt-0.5">{description}</p>
    </div>
  );
}

export function LoadingState() {
  return (
    <div className="rounded-card border border-line bg-surface p-4 space-y-3" aria-busy="true">
      <div className="h-4 w-28 rounded bg-line/80 animate-pulse" />
      <div className="h-12 w-full rounded bg-line/60 animate-pulse" />
      <div className="h-4 w-44 rounded bg-line/80 animate-pulse" />
    </div>
  );
}

export function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div className="rounded-card border border-red-brand/30 bg-red-soft p-4 flex items-start gap-3">
      <AlertCircle className="w-5 h-5 text-red-brand shrink-0 mt-0.5" />
      <div className="flex-1 min-w-0">
        <p className="text-[14px] font-semibold text-ink">Unable to load data</p>
        <p className="text-[13px] text-muted mt-0.5">{message}</p>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="mt-2.5 h-[44px] px-4 rounded-btn border border-red-brand text-red-brand font-semibold text-[14px] bg-bg active:bg-red-soft"
          >
            Try Again
          </button>
        )}
      </div>
    </div>
  );
}
