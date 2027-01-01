import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import type { Game, GameInput, GameStatus, GameTier } from '../../shared/types.js';
import { clampRating, normalizeGameStatus, normalizeGameTier } from './validation.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(__dirname, '..', 'data');
const DATA_FILE = path.join(DATA_DIR, 'games.json');

async function ensureDataFile(): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  try {
    await fs.access(DATA_FILE);
  } catch {
    await fs.writeFile(DATA_FILE, '[]\n', 'utf-8');
  }
}

async function writeGamesToJson(games: Game[]): Promise<void> {
  await ensureDataFile();
  const tmpFile = `${DATA_FILE}.${crypto.randomBytes(4).toString('hex')}.tmp`;
  await fs.writeFile(tmpFile, JSON.stringify(games, null, 2) + '\n', 'utf-8');
  await fs.rename(tmpFile, DATA_FILE);
}

export async function readGamesFromJson(): Promise<Game[]> {
  await ensureDataFile();
  const raw = await fs.readFile(DATA_FILE, 'utf-8');
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map((item) => {
      const g = (item && typeof item === 'object' ? item : {}) as Partial<Game>;
      const rawRatings = (g.ratings && typeof g.ratings === 'object'
        ? g.ratings
        : {}) as Record<string, unknown>;
      return {
        ...g,
        genre: typeof g.genre === 'string' ? g.genre : '',
        status: normalizeGameStatus(g.status),
        tier: normalizeGameTier(g.tier),
        playedDate: typeof g.playedDate === 'string' ? g.playedDate : '',
        ratings: {
          gameplay: clampRating(rawRatings.gameplay),
          story: clampRating(rawRatings.story),
          music: clampRating(rawRatings.music),
        },
      } as Game;
    });
  } catch {
    return [];
  }
}

export async function createGameInJson(input: GameInput): Promise<Game> {
  const now = new Date().toISOString();
  const id = crypto.randomUUID();
  const status: GameStatus = input.status ?? 'played';
  const genre = input.genre ?? '';

  const games = await readGamesFromJson();
  const record: Game = {
    id,
    title: input.title,
    platform: input.platform,
    genre,
    status,
    tier: input.tier ?? null,
    playedDate: input.playedDate,
    ratings: input.ratings,
    notes: input.notes ?? '',
    coverUrl: input.coverUrl ?? '',
    createdAt: now,
    updatedAt: now,
  };
  games.unshift(record);
  await writeGamesToJson(games);
  return record;
}

export async function updateGameInJson(
  id: string,
  input: GameInput,
): Promise<Game | null> {
  const status: GameStatus = input.status ?? 'played';
  const genre = input.genre ?? '';

  const games = await readGamesFromJson();
  const index = games.findIndex((g) => g.id === id);
  if (index === -1) return null;

  const updated: Game = {
    ...games[index],
    title: input.title,
    platform: input.platform,
    genre,
    status,
    tier: input.tier !== undefined ? input.tier : games[index].tier,
    playedDate: input.playedDate,
    ratings: input.ratings,
    notes: input.notes ?? '',
    coverUrl: input.coverUrl ?? '',
    updatedAt: new Date().toISOString(),
  };
  games[index] = updated;
  await writeGamesToJson(games);
  return updated;
}

export async function updateGameTierInJson(
  id: string,
  tier: GameTier | null,
): Promise<Game | null> {
  const games = await readGamesFromJson();
  const index = games.findIndex((g) => g.id === id);
  if (index === -1) return null;

  const updated: Game = {
    ...games[index],
    tier,
    updatedAt: new Date().toISOString(),
  };
  games[index] = updated;
  await writeGamesToJson(games);
  return updated;
}

export async function deleteGameFromJson(id: string): Promise<boolean> {
  const games = await readGamesFromJson();
  const next = games.filter((g) => g.id !== id);
  if (next.length === games.length) return false;
  await writeGamesToJson(next);
  return true;
}
