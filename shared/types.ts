export type GameStatus = 'played' | 'playing' | 'upcoming';

export interface GameRatings {
  gameplay: number | null;
  story: number | null;
  music: number | null;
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
  notes?: string;
  coverUrl?: string;
}

export interface CoverCandidate {
  title: string;
  coverUrl: string;
  source: 'Steam' | 'Wikipedia' | 'Nintendo';
  genre?: string;
}
