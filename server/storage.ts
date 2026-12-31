import { getSupabaseClient, isSupabaseConfigured } from './supabase.js';
import type { Game, GameInput, GameRatings, GameStatus } from '../shared/types.js';
import { validateGameInput } from './storage/validation.js';
import {
  createGameInJson,
  deleteGameFromJson,
  readGamesFromJson,
  updateGameInJson,
} from './storage/jsonStore.js';
import {
  createGameInSupabase,
  deleteGameFromSupabase,
  readGamesFromSupabase,
  updateGameInSupabase,
} from './storage/supabaseStore.js';

export type { GameStatus, GameRatings, GameInput };
export type GameRecord = Game;
export { validateGameInput };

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

export async function deleteGame(id: string): Promise<boolean> {
  const supabase = getSupabaseClient();
  if (supabase) {
    return deleteGameFromSupabase(supabase, id);
  }
  return deleteGameFromJson(id);
}
