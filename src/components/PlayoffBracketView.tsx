import { Lock, Trophy } from 'lucide-react';
import { getPlayoffPlacements, getSetsWon } from '../domain/playoff';
import type {
  PlayoffBracket,
  PlayoffMatch,
  PlayoffMatchKey,
  SponsorInfo,
  Team,
} from '../domain/types';
import { teamNameById } from '../utils/adapters';
import { SponsorBadge } from './SponsorBadge';

interface PlayoffBracketViewProps {
  bracket: PlayoffBracket;
  teams: Team[];
  sponsor?: SponsorInfo;
  isAdmin?: boolean;
  onSelectTeam?: (teamId: string) => void;
  onManageMatch?: (key: PlayoffMatchKey) => void;
}

function MatchCard({
  match,
  teams,
  subtitle,
  badge,
  isAdmin,
  sponsor,
  onSelectTeam,
  onManageMatch,
}: {
  match: PlayoffMatch;
  teams: Team[];
  subtitle: string;
  badge?: string;
  isAdmin?: boolean;
  sponsor?: SponsorInfo;
  onSelectTeam?: (teamId: string) => void;
  onManageMatch?: (key: PlayoffMatchKey) => void;
}) {
  const locked = match.status === 'locked';
  const setsWon = getSetsWon(match.sets);
  const nameA = match.teamAId ? teamNameById(teams, match.teamAId) : 'TBD';
  const nameB = match.teamBId ? teamNameById(teams, match.teamBId) : 'TBD';
  const isFinal = match.key === 'F';

  return (
    <div
      className={`rounded-card border p-3.5 space-y-2.5 ${
        isFinal
          ? 'bg-ink text-bg border-ink'
          : locked
          ? 'bg-surface border-dashed border-line'
          : 'bg-bg border-line'
      }`}
    >
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-1.5">
          <span
            className={`font-display font-extrabold text-[18px] uppercase leading-none ${
              isFinal ? 'text-bg' : 'text-ink'
            }`}
          >
            {match.label}
          </span>
          {badge && (
            <span
              className={`rounded-pill px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.06em] ${
                isFinal
                  ? 'bg-emerald-brand text-bg'
                  : 'bg-surface text-muted border border-line'
              }`}
            >
              {badge}
            </span>
          )}
        </div>

        {locked ? (
          <span className="inline-flex items-center gap-1 rounded-pill px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.06em] bg-bg border border-line text-muted">
            <Lock className="w-3 h-3" />
            {match.dependencyLabel || 'Locked'}
          </span>
        ) : (
          <span
            className={`rounded-pill px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.06em] ${
              match.status === 'live'
                ? 'bg-emerald-soft text-emerald-brand'
                : match.status === 'completed' ||
                  match.status === 'walkover' ||
                  match.status === 'canceled'
                ? isFinal
                  ? 'bg-bg/15 text-bg'
                  : 'bg-surface text-muted border border-line'
                : 'bg-amber-soft text-amber-brand'
            }`}
          >
            {match.status === 'walkover'
              ? 'Walkover'
              : match.status === 'canceled'
              ? 'Canceled'
              : match.status}
          </span>
        )}
      </div>

      <p
        className={`text-[11px] uppercase tracking-[0.06em] ${
          isFinal ? 'text-bg/65' : 'text-muted'
        }`}
      >
        {subtitle}
      </p>

      <div className="space-y-1.5">
        {[
          {
            id: match.teamAId,
            seed: match.seedA,
            name: nameA,
            sets: setsWon.a,
            isWinner: Boolean(match.winnerId && match.winnerId === match.teamAId),
          },
          {
            id: match.teamBId,
            seed: match.seedB,
            name: nameB,
            sets: setsWon.b,
            isWinner: Boolean(match.winnerId && match.winnerId === match.teamBId),
          },
        ].map((side, i) => (
          <div
            key={i}
            className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-btn ${
              side.isWinner
                ? isFinal
                  ? 'bg-emerald-brand/25'
                  : 'bg-emerald-soft'
                : isFinal
                ? 'bg-bg/10'
                : 'bg-surface'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              {side.seed !== null && (
                <span
                  className={`font-display font-extrabold text-[13px] px-1.5 py-0.5 rounded bg-bg border border-line text-ink tabular-nums`}
                >
                  #{side.seed}
                </span>
              )}
              {side.id ? (
                <button
                  type="button"
                  onClick={() => onSelectTeam?.(side.id!)}
                  className={`text-left text-[14px] truncate hover:underline ${
                    side.isWinner
                      ? isFinal
                        ? 'font-bold text-bg'
                        : 'font-bold text-emerald-brand'
                      : isFinal
                      ? 'font-medium text-bg/90'
                      : 'font-medium text-ink'
                  }`}
                >
                  {side.name}
                </button>
              ) : (
                <span className={`text-[14px] italic ${isFinal ? 'text-bg/50' : 'text-muted'}`}>
                  {side.name}
                </span>
              )}
            </div>

            {!locked && (match.sets.length > 0 || match.status === 'live') && (
              <span
                className={`font-display font-extrabold text-[20px] leading-none tabular-nums ${
                  isFinal ? 'text-bg' : 'text-ink'
                }`}
              >
                {side.sets}
              </span>
            )}
          </div>
        ))}
      </div>

      {match.sets.length > 0 && (
        <div
          className={`flex items-center gap-1.5 flex-wrap text-[11px] font-semibold tabular-nums ${
            isFinal ? 'text-bg/75' : 'text-muted'
          }`}
        >
          <span>Sets:</span>
          {match.sets.map((s, idx) => (
            <span
              key={idx}
              className={`px-1.5 py-0.5 rounded ${
                isFinal ? 'bg-bg/15 text-bg' : 'bg-surface border border-line text-ink'
              }`}
            >
              {s.a}–{s.b}
            </span>
          ))}
        </div>
      )}

      {match.reason && (
        <p className={`text-[12px] font-medium ${isFinal ? 'text-amber-brand' : 'text-amber-brand'}`}>
          {match.reason}
        </p>
      )}

      {isFinal && sponsor && (
        <div className="pt-1">
          <SponsorBadge sponsor={sponsor} variant="dark" compact />
        </div>
      )}

      {isAdmin && !locked && onManageMatch && (
        <button
          type="button"
          onClick={() => onManageMatch(match.key)}
          className={`w-full min-h-[44px] rounded-btn text-[13px] font-bold uppercase tracking-[0.04em] active:opacity-90 ${
            isFinal
              ? 'bg-emerald-brand text-bg'
              : 'bg-ink text-bg'
          }`}
        >
          {match.status === 'scheduled'
            ? `Start / Score ${match.key}`
            : match.status === 'live'
            ? `Score ${match.key}`
            : `Edit ${match.key}`}
        </button>
      )}
    </div>
  );
}

export function PlayoffBracketView({
  bracket,
  teams,
  sponsor,
  isAdmin = false,
  onSelectTeam,
  onManageMatch,
}: PlayoffBracketViewProps) {
  const placements = getPlayoffPlacements(bracket);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">
          Map to Final • Best of 3 to 21 (Cap 30)
        </p>
        <span className="rounded-pill px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.06em] bg-surface border border-line text-muted">
          {bracket.mode === 'manual' ? 'Manual Seeds' : 'Auto Seeds'}
        </span>
      </div>

      {/* Seed strip */}
      <div className="grid grid-cols-2 gap-2">
        {bracket.seeds.map((id, idx) => (
          <button
            key={id}
            type="button"
            onClick={() => onSelectTeam?.(id)}
            className="rounded-btn border border-line bg-surface px-2.5 py-2 text-left flex items-center gap-2 min-w-0 hover:border-emerald-brand/50"
          >
            <span className="font-display font-extrabold text-[15px] text-ink tabular-nums shrink-0">
              #{idx + 1}
            </span>
            <div className="min-w-0">
              <div className="text-[13px] font-semibold text-ink truncate">
                {teamNameById(teams, id)}
              </div>
              <div className="text-[10px] font-semibold uppercase tracking-[0.05em] text-muted">
                {idx < 2 ? 'Double Chance' : 'Single Chance'}
              </div>
            </div>
          </button>
        ))}
      </div>

      <MatchCard
        match={bracket.matches.Q1}
        teams={teams}
        subtitle="Seed #1 vs Seed #2 • Winner → Final • Loser → Q2"
        badge="Double Chance"
        isAdmin={isAdmin}
        onSelectTeam={onSelectTeam}
        onManageMatch={onManageMatch}
      />

      <MatchCard
        match={bracket.matches.E}
        teams={teams}
        subtitle="Seed #3 vs Seed #4 • Winner → Q2 • Loser → 4th Place"
        badge="Single Chance"
        isAdmin={isAdmin}
        onSelectTeam={onSelectTeam}
        onManageMatch={onManageMatch}
      />

      <MatchCard
        match={bracket.matches.Q2}
        teams={teams}
        subtitle="Loser of Q1 vs Winner of E • Winner → Final • Loser → 3rd Place"
        isAdmin={isAdmin}
        onSelectTeam={onSelectTeam}
        onManageMatch={onManageMatch}
      />

      <MatchCard
        match={bracket.matches.F}
        teams={teams}
        subtitle="Winner of Q1 vs Winner of Q2 • Champion Decider"
        badge="Grand Final"
        isAdmin={isAdmin}
        sponsor={sponsor}
        onSelectTeam={onSelectTeam}
        onManageMatch={onManageMatch}
      />

      {(placements.championId ||
        placements.runnerUpId ||
        placements.thirdPlaceId ||
        placements.fourthPlaceId) && (
        <div className="rounded-card border border-line bg-surface p-3.5 space-y-2">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">
            <Trophy className="w-3.5 h-3.5 text-emerald-brand" />
            Final Placements
          </div>
          <div className="grid grid-cols-1 divide-y divide-line">
            {[
              { label: '1st Champion', id: placements.championId, tone: 'text-emerald-brand' },
              { label: '2nd Runner-Up', id: placements.runnerUpId, tone: 'text-ink' },
              { label: '3rd Place', id: placements.thirdPlaceId, tone: 'text-muted' },
              { label: '4th Place', id: placements.fourthPlaceId, tone: 'text-muted' },
            ]
              .filter((p) => p.id)
              .map((p) => (
                <div key={p.label} className="py-1.5 flex items-center justify-between gap-2">
                  <span className={`text-[12px] font-bold uppercase tracking-[0.05em] ${p.tone}`}>
                    {p.label}
                  </span>
                  <button
                    type="button"
                    onClick={() => p.id && onSelectTeam?.(p.id)}
                    className="text-[14px] font-semibold text-ink hover:underline truncate"
                  >
                    {teamNameById(teams, p.id!)}
                  </button>
                </div>
              ))}
          </div>
        </div>
      )}
    </div>
  );
}
