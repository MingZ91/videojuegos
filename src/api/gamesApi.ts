import type {
  AssistantTurnRequest,
  AssistantTurnResponse,
  CoverCandidate,
  Game,
  GameInput,
} from '../types';

async function parseJson<T>(res: Response): Promise<T> {
  if (!res.ok) {
    let message = 'Error de comunicación con el servidor.';
    try {
      const body = (await res.json()) as { error?: string };
      if (body.error) message = body.error;
    } catch {
      // Keep fallback message
    }
    throw new Error(message);
  }
  return (await res.json()) as T;
}

export async function fetchGames(): Promise<Game[]> {
  const res = await fetch('/api/games');
  return parseJson<Game[]>(res);
}

export async function createGameApi(input: GameInput): Promise<Game> {
  const res = await fetch('/api/games', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  return parseJson<Game>(res);
}

export async function updateGameApi(id: string, input: GameInput): Promise<Game> {
  const res = await fetch(`/api/games/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  return parseJson<Game>(res);
}

export async function deleteGameApi(id: string): Promise<void> {
  const res = await fetch(`/api/games/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
  if (!res.ok) {
    throw new Error('No se pudo eliminar el juego.');
  }
}

export async function searchCoversApi(query: string, signal?: AbortSignal): Promise<CoverCandidate[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];
  const res = await fetch(`/api/covers/search?q=${encodeURIComponent(trimmed)}`, { signal });
  return parseJson<CoverCandidate[]>(res);
}

export async function sendAssistantTurnApi(
  payload: AssistantTurnRequest,
  signal?: AbortSignal,
): Promise<AssistantTurnResponse> {
  const res = await fetch('/api/ai/game-assistant', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal,
  });
  return parseJson<AssistantTurnResponse>(res);
}
