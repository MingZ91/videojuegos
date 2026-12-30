import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

export interface GameRatings {
  gameplay: number;
  story: number;
  music: number;
}

export interface GameRecord {
  id: string;
  title: string;
  platform: string;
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
  playedDate: string;
  ratings: GameRatings;
  notes?: string;
  coverUrl?: string;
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

export async function readGames(): Promise<GameRecord[]> {
  await ensureDataFile();
  const raw = await fs.readFile(DATA_FILE, 'utf-8');
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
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

  if (!title) {
    return { ok: false, error: 'El título del juego es obligatorio.' };
  }
  if (!platform) {
    return { ok: false, error: 'La plataforma es obligatoria.' };
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(playedDate)) {
    return { ok: false, error: 'La fecha de jugado debe tener formato AAAA-MM-DD.' };
  }

  const rawRatings = (input.ratings && typeof input.ratings === 'object'
    ? input.ratings
    : {}) as Record<string, unknown>;

  const coverUrl = typeof input.coverUrl === 'string' ? input.coverUrl.trim() : '';
  const notes = typeof input.notes === 'string' ? input.notes : '';

  return {
    ok: true,
    data: {
      title,
      platform,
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
  const games = await readGames();
  const now = new Date().toISOString();
  const record: GameRecord = {
    id: crypto.randomUUID(),
    title: input.title,
    platform: input.platform,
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
  const games = await readGames();
  const index = games.findIndex((g) => g.id === id);
  if (index === -1) return null;

  const updated: GameRecord = {
    ...games[index],
    title: input.title,
    platform: input.platform,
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
  const games = await readGames();
  const next = games.filter((g) => g.id !== id);
  if (next.length === games.length) return false;
  await writeGames(next);
  return true;
}
