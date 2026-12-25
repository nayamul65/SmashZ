import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { SponsorInfo, TournamentRecord, TournamentState } from '../domain/types';

const supabaseUrl =
  typeof import.meta !== 'undefined' ? String(import.meta.env?.VITE_SUPABASE_URL ?? '').trim() : '';
const supabaseAnonKey =
  typeof import.meta !== 'undefined'
    ? String(import.meta.env?.VITE_SUPABASE_ANON_KEY ?? '').trim()
    : '';

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    })
  : null;

export interface TournamentRow {
  id: string;
  name: string;
  data: Record<string, unknown>;
  admin_pin: string;
  updated_at: string;
}

interface StoredCloudPayload {
  __hubMeta?: {
    slug?: string;
    status?: 'active' | 'archived';
    sponsor?: SponsorInfo;
    createdAt?: string;
  };
  state?: TournamentState;
}

export function serializeTournamentForCloud(record: TournamentRecord): Record<string, unknown> {
  const payload: StoredCloudPayload = {
    __hubMeta: {
      slug: record.slug,
      status: record.status,
      sponsor: record.sponsor,
      createdAt: record.createdAt,
    },
    state: record.data,
  };
  return payload as unknown as Record<string, unknown>;
}

export function deserializeTournamentFromCloud(
  row: TournamentRow,
  fallbackData: TournamentState,
): TournamentRecord {
  const raw = (row.data ?? {}) as StoredCloudPayload & Partial<TournamentState>;
  const meta = raw.__hubMeta;

  const data: TournamentState =
    raw.state && Array.isArray(raw.state.teams) && Array.isArray(raw.state.matches)
      ? raw.state
      : Array.isArray(raw.teams) && Array.isArray(raw.matches) && raw.config
      ? (raw as TournamentState)
      : fallbackData;

  return {
    id: row.id,
    name: row.name,
    slug: meta?.slug || row.id,
    status: meta?.status === 'archived' ? 'archived' : 'active',
    sponsor: meta?.sponsor,
    createdAt: meta?.createdAt || row.updated_at || new Date().toISOString(),
    updatedAt: row.updated_at || new Date().toISOString(),
    data,
  };
}

export async function fetchAllTournaments(): Promise<TournamentRow[] | null> {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('tournaments')
    .select('id, name, data, admin_pin, updated_at')
    .order('updated_at', { ascending: false });

  if (error) {
    console.warn('[SmashZ Supabase] fetchAllTournaments failed:', error.code, error.message);
    return null;
  }
  return (data ?? []) as TournamentRow[];
}

export async function upsertTournamentRow(
  record: TournamentRecord,
  adminPin: string,
): Promise<boolean> {
  if (!supabase) return false;
  const { error } = await supabase.from('tournaments').upsert(
    {
      id: record.id,
      name: record.name,
      data: serializeTournamentForCloud(record),
      admin_pin: adminPin,
      updated_at: record.updatedAt || new Date().toISOString(),
    },
    { onConflict: 'id' },
  );
  if (error) {
    console.warn('[SmashZ Supabase] upsertTournamentRow failed:', error.code, error.message);
    return false;
  }
  return true;
}

export async function updateTournamentPinInCloud(
  tournamentId: string,
  adminPin: string,
): Promise<boolean> {
  if (!supabase) return false;
  const { error } = await supabase
    .from('tournaments')
    .update({
      admin_pin: adminPin,
      updated_at: new Date().toISOString(),
    })
    .eq('id', tournamentId);
  if (error) {
    console.warn('[SmashZ Supabase] updateTournamentPinInCloud failed:', error.code, error.message);
    return false;
  }
  return true;
}
