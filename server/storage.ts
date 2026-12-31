import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { getSupabaseClient, isSupabaseConfigured } from './supabase.js';

export type GameStatus = 'played' | 'upcoming';

export interface GameRatings {
  gameplay: number;
  story: number;
  music: number;
}

export interface GameRecord {
  id: string;
  title: string;
  platform: string;
  genre: string;
  status: GameStatus;
  playedDate: string;
  ratings: GameRatings;
  notes: string;
  coverUrl: string;
  createdAt: string;
  updatedAt: string;
}

export interface GameInput {
  title: string;
  platform: string;
  genre?: string;
  status?: GameStatus;
  playedDate: string;
  ratings: GameRatings;
  notes?: string;
  coverUrl?: string;
}

interface SupabaseGameRow {
  id: string;
  title: string;
  platform: string;
  genre?: string | null;
  status?: GameStatus | null;
  played_date: string | null;
  rating_gameplay: number;
  rating_story: number;
  rating_music: number;
  notes: string | null;
  cover_url: string | null;
  created_at: string;
  updated_at: string;
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isValidUuid(id: string): boolean {
  return UUID_REGEX.test(id);
}

export function getStorageMode(): 'supabase' | 'json' {
  return isSupabaseConfigured() ? 'supabase' : 'json';
}

function mapRowToGameRecord(row: SupabaseGameRow): GameRecord {
  return {
    id: row.id,
    title: row.title,
    platform: row.platform,
    genre: row.genre ?? '',
    status: row.status === 'upcoming' ? 'upcoming' : 'played',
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

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'games.json');

async function ensureDataFile(): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  try {
    await fs.access(DATA_FILE);
  } catch {
    await fs.writeFile(DATA_FILE, '[]\n', 'utf-8');
  }
}

async function readGamesFromJson(): Promise<GameRecord[]> {
  await ensureDataFile();
  const raw = await fs.readFile(DATA_FILE, 'utf-8');
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map((item) => {
      const g = (item && typeof item === 'object' ? item : {}) as Partial<GameRecord>;
      return {
        ...g,
        genre: typeof g.genre === 'string' ? g.genre : '',
        status: g.status === 'upcoming' ? 'upcoming' : 'played',
        playedDate: typeof g.playedDate === 'string' ? g.playedDate : '',
      } as GameRecord;
    });
  } catch {
    return [];
  }
}

export async function readGames(): Promise<GameRecord[]> {
  const supabase = getSupabaseClient();
  if (supabase) {
    const { data, error } = await supabase
      .from('games')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      throw error;
    }

    return (data ?? []).map((row) => mapRowToGameRecord(row as SupabaseGameRow));
  }

  return readGamesFromJson();
}

async function writeGames(games: GameRecord[]): Promise<void> {
  await ensureDataFile();
  const tmpFile = `${DATA_FILE}.${crypto.randomBytes(4).toString('hex')}.tmp`;
  await fs.writeFile(tmpFile, JSON.stringify(games, null, 2) + '\n', 'utf-8');
  await fs.rename(tmpFile, DATA_FILE);
}

function clampRating(value: unknown): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return 3;
  return Math.max(1, Math.min(5, Math.round(num)));
}

export function validateGameInput(body: unknown): { ok: true; data: GameInput } | { ok: false; error: string } {
  if (!body || typeof body !== 'object') {
    return { ok: false, error: 'Datos del juego inválidos.' };
  }
  const input = body as Record<string, unknown>;
  const title = typeof input.title === 'string' ? input.title.trim() : '';
  const platform = typeof input.platform === 'string' ? input.platform.trim() : '';
  const playedDate = typeof input.playedDate === 'string' ? input.playedDate.trim() : '';

  const rawStatus =
    typeof input.status === 'string' ? input.status.trim() : input.status;
  let status: GameStatus = 'played';
  if (rawStatus !== undefined && rawStatus !== null && rawStatus !== '') {
    if (rawStatus === 'played' || rawStatus === 'upcoming') {
      status = rawStatus;
    } else {
      return {
        ok: false,
        error: 'El estado del juego debe ser "played" o "upcoming".',
      };
    }
  }

  if (!title) {
    return { ok: false, error: 'El título del juego es obligatorio.' };
  }
  if (!platform) {
    return { ok: false, error: 'La plataforma es obligatoria.' };
  }
  if (status === 'played') {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(playedDate)) {
      return { ok: false, error: 'La fecha de jugado debe tener formato AAAA-MM-DD.' };
    }
  } else if (playedDate !== '' && !/^\d{4}-\d{2}-\d{2}$/.test(playedDate)) {
    return { ok: false, error: 'La fecha debe tener formato AAAA-MM-DD.' };
  }

  const rawRatings = (input.ratings && typeof input.ratings === 'object'
    ? input.ratings
    : {}) as Record<string, unknown>;

  const coverUrl = typeof input.coverUrl === 'string' ? input.coverUrl.trim() : '';
  const notes = typeof input.notes === 'string' ? input.notes : '';
  const genre = typeof input.genre === 'string' ? input.genre.trim() : '';

  return {
    ok: true,
    data: {
      title,
      platform,
      genre,
      status,
      playedDate,
      ratings: {
        gameplay: clampRating(rawRatings.gameplay),
        story: clampRating(rawRatings.story),
        music: clampRating(rawRatings.music),
      },
      notes,
      coverUrl,
    },
  };
}

export async function createGame(input: GameInput): Promise<GameRecord> {
  const now = new Date().toISOString();
  const id = crypto.randomUUID();
  const status: GameStatus = input.status ?? 'played';
  const genre = input.genre ?? '';
  const supabase = getSupabaseClient();

  if (supabase) {
    const { data, error } = await supabase
      .from('games')
      .insert({
        id,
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

  const games = await readGamesFromJson();
  const record: GameRecord = {
    id,
    title: input.title,
    platform: input.platform,
    genre,
    status,
    playedDate: input.playedDate,
    ratings: input.ratings,
    notes: input.notes ?? '',
    coverUrl: input.coverUrl ?? '',
    createdAt: now,
    updatedAt: now,
  };
  games.unshift(record);
  await writeGames(games);
  return record;
}

export async function updateGame(id: string, input: GameInput): Promise<GameRecord | null> {
  const status: GameStatus = input.status ?? 'played';
  const genre = input.genre ?? '';
  const supabase = getSupabaseClient();
  if (supabase) {
    if (!isValidUuid(id)) {
      return null;
    }

    const { data, error } = await supabase
      .from('games')
      .update({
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

  const games = await readGamesFromJson();
  const index = games.findIndex((g) => g.id === id);
  if (index === -1) return null;

  const updated: GameRecord = {
    ...games[index],
    title: input.title,
    platform: input.platform,
    genre,
    status,
    playedDate: input.playedDate,
    ratings: input.ratings,
    notes: input.notes ?? '',
    coverUrl: input.coverUrl ?? '',
    updatedAt: new Date().toISOString(),
  };
  games[index] = updated;
  await writeGames(games);
  return updated;
}

export async function deleteGame(id: string): Promise<boolean> {
  const supabase = getSupabaseClient();
  if (supabase) {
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

  const games = await readGamesFromJson();
  const next = games.filter((g) => g.id !== id);
  if (next.length === games.length) return false;
  await writeGames(next);
  return true;
}
