import crypto from 'node:crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Game, GameInput, GameStatus, GameTier } from '../../shared/types.js';
import { clampRating, normalizeGameStatus, normalizeGameTier } from './validation.js';

export interface SupabaseGameRow {
  id: string;
  title: string;
  platform: string;
  genre?: string | null;
  status?: GameStatus | null;
  tier?: GameTier | null;
  played_date: string | null;
  rating_gameplay: number | null;
  rating_story: number | null;
  rating_music: number | null;
  notes: string | null;
  cover_url: string | null;
  created_at: string;
  updated_at: string;
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isValidUuid(id: string): boolean {
  return UUID_REGEX.test(id);
}

export function mapRowToGameRecord(row: SupabaseGameRow): Game {
  return {
    id: row.id,
    title: row.title,
    platform: row.platform,
    genre: row.genre ?? '',
    status: normalizeGameStatus(row.status),
    tier: normalizeGameTier(row.tier),
    playedDate: row.played_date ?? '',
    ratings: {
      gameplay: clampRating(row.rating_gameplay),
      story: clampRating(row.rating_story),
      music: clampRating(row.rating_music),
    },
    notes: row.notes ?? '',
    coverUrl: row.cover_url ?? '',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function readGamesFromSupabase(
  supabase: SupabaseClient,
): Promise<Game[]> {
  const { data, error } = await supabase
    .from('games')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    throw error;
  }

  return (data ?? []).map((row) => mapRowToGameRecord(row as SupabaseGameRow));
}

export async function createGameInSupabase(
  supabase: SupabaseClient,
  input: GameInput,
): Promise<Game> {
  const now = new Date().toISOString();
  const id = crypto.randomUUID();
  const status: GameStatus = input.status ?? 'played';
  const genre = input.genre ?? '';

  const { data, error } = await supabase
    .from('games')
    .insert({
      id,
      title: input.title,
      platform: input.platform,
      genre,
      status,
      tier: input.tier ?? null,
      played_date: input.playedDate || null,
      rating_gameplay: input.ratings.gameplay,
      rating_story: input.ratings.story,
      rating_music: input.ratings.music,
      notes: input.notes ?? '',
      cover_url: input.coverUrl ?? '',
      created_at: now,
      updated_at: now,
    })
    .select()
    .single();

  if (error) {
    throw error;
  }

  return mapRowToGameRecord(data as SupabaseGameRow);
}

export async function updateGameInSupabase(
  supabase: SupabaseClient,
  id: string,
  input: GameInput,
): Promise<Game | null> {
  if (!isValidUuid(id)) {
    return null;
  }

  const status: GameStatus = input.status ?? 'played';
  const genre = input.genre ?? '';

  const updatePayload: Record<string, unknown> = {
    title: input.title,
    platform: input.platform,
    genre,
    status,
    played_date: input.playedDate || null,
    rating_gameplay: input.ratings.gameplay,
    rating_story: input.ratings.story,
    rating_music: input.ratings.music,
    notes: input.notes ?? '',
    cover_url: input.coverUrl ?? '',
    updated_at: new Date().toISOString(),
  };

  if (input.tier !== undefined) {
    updatePayload.tier = input.tier;
  }

  const { data, error } = await supabase
    .from('games')
    .update(updatePayload)
    .eq('id', id)
    .select()
    .maybeSingle();

  if (error) {
    throw error;
  }

  if (!data) {
    return null;
  }

  return mapRowToGameRecord(data as SupabaseGameRow);
}

export async function updateGameTierInSupabase(
  supabase: SupabaseClient,
  id: string,
  tier: GameTier | null,
): Promise<Game | null> {
  if (!isValidUuid(id)) {
    return null;
  }

  const { data, error } = await supabase
    .from('games')
    .update({
      tier,
      updated_at: new Date().toISOString(),
    })
    .eq('id', id)
    .select()
    .maybeSingle();

  if (error) {
    throw error;
  }

  if (!data) {
    return null;
  }

  return mapRowToGameRecord(data as SupabaseGameRow);
}

export async function deleteGameFromSupabase(
  supabase: SupabaseClient,
  id: string,
): Promise<boolean> {
  if (!isValidUuid(id)) {
    return false;
  }

  const { data, error } = await supabase
    .from('games')
    .delete()
    .eq('id', id)
    .select('id')
    .maybeSingle();

  if (error) {
    throw error;
  }

  return Boolean(data);
}
