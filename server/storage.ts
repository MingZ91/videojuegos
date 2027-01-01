import { getSupabaseClient, isSupabaseConfigured } from './supabase.js';
import type { Game, GameInput, GameRatings, GameStatus, GameTier } from '../shared/types.js';
import { validateGameInput, validateGameTierInput } from './storage/validation.js';
import {
  createGameInJson,
  deleteGameFromJson,
  readGamesFromJson,
  updateGameInJson,
  updateGameTierInJson,
} from './storage/jsonStore.js';
import {
  createGameInSupabase,
  deleteGameFromSupabase,
  readGamesFromSupabase,
  updateGameInSupabase,
  updateGameTierInSupabase,
} from './storage/supabaseStore.js';

export type { GameStatus, GameTier, GameRatings, GameInput };
export type GameRecord = Game;
export { validateGameInput, validateGameTierInput };

export function getStorageMode(): 'supabase' | 'json' {
  return isSupabaseConfigured() ? 'supabase' : 'json';
}

export async function readGames(): Promise<GameRecord[]> {
  const supabase = getSupabaseClient();
  if (supabase) {
    return readGamesFromSupabase(supabase);
  }
  return readGamesFromJson();
}

export async function createGame(input: GameInput): Promise<GameRecord> {
  const supabase = getSupabaseClient();
  if (supabase) {
    return createGameInSupabase(supabase, input);
  }
  return createGameInJson(input);
}

export async function updateGame(
  id: string,
  input: GameInput,
): Promise<GameRecord | null> {
  const supabase = getSupabaseClient();
  if (supabase) {
    return updateGameInSupabase(supabase, id, input);
  }
  return updateGameInJson(id, input);
}

export async function updateGameTier(
  id: string,
  tier: GameTier | null,
): Promise<GameRecord | null> {
  const supabase = getSupabaseClient();
  if (supabase) {
    return updateGameTierInSupabase(supabase, id, tier);
  }
  return updateGameTierInJson(id, tier);
}

export async function deleteGame(id: string): Promise<boolean> {
  const supabase = getSupabaseClient();
  if (supabase) {
    return deleteGameFromSupabase(supabase, id);
  }
  return deleteGameFromJson(id);
}
