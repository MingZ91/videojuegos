import type { GameInput, GameStatus, GameTier } from '../../shared/types.js';

export function clampRating(value: unknown): number | null {
  if (
    value === undefined ||
    value === null ||
    value === '' ||
    value === 0 ||
    value === 'na' ||
    value === 'N/A'
  ) {
    return null;
  }
  const num = Number(value);
  if (!Number.isFinite(num)) return null;
  return Math.max(1, Math.min(5, Math.round(num)));
}

export function normalizeGameStatus(value: unknown): GameStatus {
  if (value === 'playing') return 'playing';
  if (value === 'upcoming') return 'upcoming';
  return 'played';
}

export function normalizeGameTier(value: unknown): GameTier | null {
  if (
    value === 'S' ||
    value === 'A' ||
    value === 'B' ||
    value === 'C' ||
    value === 'D'
  ) {
    return value;
  }
  return null;
}

export function validateGameTierInput(
  body: unknown,
): { ok: true; tier: GameTier | null } | { ok: false; error: string } {
  if (!body || typeof body !== 'object') {
    return { ok: false, error: 'El tier debe ser S, A, B, C, D o vacío.' };
  }
  const rawTier = (body as Record<string, unknown>).tier;
  if (rawTier === null || rawTier === '') {
    return { ok: true, tier: null };
  }
  if (
    rawTier === 'S' ||
    rawTier === 'A' ||
    rawTier === 'B' ||
    rawTier === 'C' ||
    rawTier === 'D'
  ) {
    return { ok: true, tier: rawTier };
  }
  return { ok: false, error: 'El tier debe ser S, A, B, C, D o vacío.' };
}

export function validateGameInput(
  body: unknown,
): { ok: true; data: GameInput } | { ok: false; error: string } {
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
    if (rawStatus === 'played' || rawStatus === 'playing' || rawStatus === 'upcoming') {
      status = rawStatus;
    } else {
      return {
        ok: false,
        error: 'El estado del juego debe ser "played", "playing" o "upcoming".',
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

  let tier: GameTier | null | undefined = undefined;
  if (input.tier !== undefined) {
    const validatedTier = validateGameTierInput({ tier: input.tier });
    if (!validatedTier.ok) {
      return { ok: false, error: validatedTier.error };
    }
    tier = validatedTier.tier;
  }

  return {
    ok: true,
    data: {
      title,
      platform,
      genre,
      status,
      tier,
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
