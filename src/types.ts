export type GameStatus = 'played' | 'upcoming';

export interface GameRatings {
  gameplay: number;
  story: number;
  music: number;
}

export interface Game {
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
  notes: string;
  coverUrl: string;
}

export interface CoverCandidate {
  title: string;
  coverUrl: string;
  source: 'Steam' | 'Wikipedia';
}

export type AssistantRole = 'assistant' | 'user';

export interface AssistantMessage {
  role: AssistantRole;
  content: string;
}

export type AssistantField =
  | 'title'
  | 'gameplay'
  | 'story'
  | 'music'
  | 'playedDate'
  | 'platform'
  | 'genre'
  | 'notes';

export interface AssistantDraft {
  title?: string;
  platform?: string;
  genre?: string;
  genreAsked?: boolean;
  playedDate?: string;
  ratings?: {
    gameplay?: number;
    story?: number;
    music?: number;
  };
  notes?: string;
  notesAsked?: boolean;
  coverUrl?: string;
}

export interface AssistantTurnRequest {
  messages: AssistantMessage[];
  draft?: AssistantDraft;
}

export interface AssistantTurnResponse {
  reply: string;
  draft: AssistantDraft;
  nextField: AssistantField | 'confirm';
  missingFields: AssistantField[];
  coverCandidates: CoverCandidate[];
  readyToSave: boolean;
  shouldSaveNow: boolean;
  mode: 'local' | 'ollama' | 'gemini';
}

export type SortOption = 'date-desc' | 'date-asc' | 'alpha-asc' | 'alpha-desc';

export type RatingFilterOption = '' | '4.5' | '4' | '3' | 'under-3';

export const DEFAULT_PLATFORMS = [
  'PC',
  'PlayStation 5',
  'PlayStation 4',
  'Xbox Series X/S',
  'Nintendo Switch 2',
  'Nintendo Switch',
  'Steam Deck',
  'Retro',
  'Otra',
] as const;

export const DEFAULT_GENRES = [
  'Acción',
  'Aventura',
  'RPG',
  'Metroidvania',
  'Plataformas',
  'Roguelike',
  'Shooter',
  'Estrategia',
  'Terror',
  'Puzle',
  'Simulación',
  'Deportes',
  'Conducción',
  'Indie',
  'Mundo abierto',
  'Otro',
] as const;

export function getAverageRating(ratings: GameRatings): number {
  return (ratings.gameplay + ratings.story + ratings.music) / 3;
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
