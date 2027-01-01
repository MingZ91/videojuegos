export type {
  CoverCandidate,
  Game,
  GameInput,
  GameRatings,
  GameStatus,
  GameTier,
} from '../shared/types';

export { DEFAULT_GENRES, DEFAULT_PLATFORMS, GAME_TIERS } from '../shared/constants';

import type { GameRatings } from '../shared/types';

export type ActiveSection = 'played' | 'upcoming' | 'tierlist';

export type SortOption = 'date-desc' | 'date-asc' | 'alpha-asc' | 'alpha-desc';

export type RatingFilterOption = '' | '4.5' | '4' | '3' | 'under-3';

export function getAverageRating(ratings: GameRatings): number | null {
  const values = [ratings.gameplay, ratings.story, ratings.music].filter(
    (v): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 1 && v <= 5,
  );
  if (values.length === 0) return null;
  const sum = values.reduce((acc, v) => acc + v, 0);
  return sum / values.length;
}

export function formatPlayedDate(isoDate: string): string {
  if (!isoDate) return '';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const date = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  if (Number.isNaN(date.getTime())) return isoDate;
  return new Intl.DateTimeFormat('es-ES', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function formatPlatformGenre(platform?: string, genre?: string): string {
  return [platform?.trim(), genre?.trim()].filter(Boolean).join(' · ');
}

export function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
