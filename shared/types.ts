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
  notes?: string;
  coverUrl?: string;
}

export interface CoverCandidate {
  title: string;
  coverUrl: string;
  source: 'Steam' | 'Wikipedia' | 'Nintendo';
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
