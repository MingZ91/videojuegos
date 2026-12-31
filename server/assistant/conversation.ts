import type { AssistantDraft, AssistantField } from '../../shared/types.js';
import { FIELD_ORDER } from './dictionaries.js';
import {
  clampRating,
  hasAnyExtractedField,
  isValidIsoDate,
  isValidRating,
  type ExtractedFields,
} from './extractors.js';

export function sanitizeDraft(input?: AssistantDraft): AssistantDraft {
  if (!input || typeof input !== 'object') return {};
  const draft: AssistantDraft = {};

  if (typeof input.title === 'string' && input.title.trim()) {
    draft.title = input.title.trim();
  }
  if (typeof input.platform === 'string' && input.platform.trim()) {
    draft.platform = input.platform.trim();
  }
  if (typeof input.genre === 'string') {
    draft.genre = input.genre.trim();
  }
  if (typeof input.genreAsked === 'boolean') {
    draft.genreAsked = input.genreAsked;
  } else if (draft.genre && draft.genre.length > 0) {
    draft.genreAsked = true;
  }
  if (isValidIsoDate(input.playedDate)) {
    draft.playedDate = input.playedDate;
  }
  if (input.ratings && typeof input.ratings === 'object') {
    const ratings: NonNullable<AssistantDraft['ratings']> = {};
    if (typeof input.ratings.gameplay === 'number' && Number.isFinite(input.ratings.gameplay)) {
      ratings.gameplay = clampRating(input.ratings.gameplay);
    }
    if (typeof input.ratings.story === 'number' && Number.isFinite(input.ratings.story)) {
      ratings.story = clampRating(input.ratings.story);
    }
    if (typeof input.ratings.music === 'number' && Number.isFinite(input.ratings.music)) {
      ratings.music = clampRating(input.ratings.music);
    }
    if (Object.keys(ratings).length > 0) {
      draft.ratings = ratings;
    }
  }
  if (typeof input.notes === 'string') {
    draft.notes = input.notes.trim();
  }
  if (typeof input.notesAsked === 'boolean') {
    draft.notesAsked = input.notesAsked;
  } else if (draft.notes && draft.notes.length > 0) {
    draft.notesAsked = true;
  }
  if (typeof input.coverUrl === 'string' && input.coverUrl.trim()) {
    draft.coverUrl = input.coverUrl.trim();
  }

  return draft;
}

export function getMissingFields(draft: AssistantDraft): AssistantField[] {
  const missing: AssistantField[] = [];
  for (const field of FIELD_ORDER) {
    switch (field) {
      case 'title':
        if (!draft.title || !draft.title.trim()) missing.push('title');
        break;
      case 'gameplay':
        if (!isValidRating(draft.ratings?.gameplay)) missing.push('gameplay');
        break;
      case 'story':
        if (!isValidRating(draft.ratings?.story)) missing.push('story');
        break;
      case 'music':
        if (!isValidRating(draft.ratings?.music)) missing.push('music');
        break;
      case 'playedDate':
        if (!isValidIsoDate(draft.playedDate)) missing.push('playedDate');
        break;
      case 'platform':
        if (!draft.platform || !draft.platform.trim()) missing.push('platform');
        break;
      case 'genre':
        if (!draft.genreAsked) missing.push('genre');
        break;
      case 'notes':
        if (!draft.notesAsked) missing.push('notes');
        break;
    }
  }
  return missing;
}

export function mergeExtractedFields(
  draft: AssistantDraft,
  extracted: ExtractedFields,
): AssistantDraft {
  const next: AssistantDraft = {
    ...draft,
    ratings: draft.ratings ? { ...draft.ratings } : undefined,
  };

  if (extracted.title) {
    next.title = extracted.title;
  }
  if (extracted.platform) {
    next.platform = extracted.platform;
  }
  if (extracted.skipGenre) {
    next.genre = '';
    next.genreAsked = true;
  } else if (extracted.genre !== undefined) {
    next.genre = extracted.genre;
    next.genreAsked = true;
  }
  if (extracted.playedDate) {
    next.playedDate = extracted.playedDate;
  }
  if (
    extracted.gameplay !== undefined ||
    extracted.story !== undefined ||
    extracted.music !== undefined
  ) {
    next.ratings = {
      ...(next.ratings ?? {}),
      ...(extracted.gameplay !== undefined ? { gameplay: extracted.gameplay } : {}),
      ...(extracted.story !== undefined ? { story: extracted.story } : {}),
      ...(extracted.music !== undefined ? { music: extracted.music } : {}),
    };
  }
  if (extracted.skipNotes) {
    next.notes = '';
    next.notesAsked = true;
  } else if (extracted.notes !== undefined) {
    next.notes = extracted.notes;
    next.notesAsked = true;
  }

  return next;
}

function formatDateForSummary(isoDate: string): string {
  const [y, m, d] = isoDate.split('-');
  return `${d}/${m}/${y}`;
}

function renderStars(count: number): string {
  return `${count}/5`;
}

export function buildSummaryReply(
  draft: AssistantDraft,
  updatedInConfirm: boolean,
): string {
  const title = draft.title ?? '';
  const platform = draft.platform ?? '';
  const genre = draft.genre?.trim() ?? '';
  const playedDate = draft.playedDate ? formatDateForSummary(draft.playedDate) : '';
  const gameplay = draft.ratings?.gameplay ?? 3;
  const story = draft.ratings?.story ?? 3;
  const music = draft.ratings?.music ?? 3;
  const notesText = draft.notes && draft.notes.trim() ? draft.notes.trim() : 'Sin notas';
  const coverNote = draft.coverUrl
    ? 'La portada se ha buscado automáticamente.'
    : 'No he encontrado portada automática, pero puedes añadirla luego o guardar igualmente.';

  const header = updatedInConfirm
    ? 'He actualizado el resumen con tu cambio:'
    : '¡Genial! Aquí tienes el resumen del juego listo para guardar:';

  const lines = [
    header,
    `• **Título:** ${title}`,
    `• **Plataforma:** ${platform}`,
  ];
  if (genre) {
    lines.push(`• **Tipo de juego:** ${genre}`);
  }
  lines.push(
    `• **Fecha:** ${playedDate}`,
    `• **Valoraciones:** Jugabilidad ${renderStars(gameplay)} · Historia ${renderStars(story)} · Música ${renderStars(music)}`,
    `• **Notas:** ${notesText}`,
    '',
    `${coverNote} ¿Confirmas para añadirlo? (Responde «sí» para guardar o indícame si quieres cambiar algún dato).`,
  );

  return lines.join('\n');
}

export function getPromptForField(field: AssistantField): string {
  switch (field) {
    case 'title':
      return '¿Qué videojuego has jugado?';
    case 'gameplay':
      return '¿Qué valoración de 1 a 5 estrellas le das a la **Jugabilidad**? (También puedes decirme Jugabilidad, Historia y Música a la vez)';
    case 'story':
      return '¿Cuántas estrellas (1 a 5) le das a la **Historia**?';
    case 'music':
      return '¿Y cuántas estrellas (1 a 5) a la **Música**?';
    case 'playedDate':
      return '¿En qué fecha lo jugaste? Puedes decirme «hoy», «ayer» o una fecha como 15/03/2026.';
    case 'platform':
      return '¿En qué plataforma lo jugaste?';
    case 'genre':
      return '¿Qué tipo o género de juego es? (Por ejemplo: RPG, Acción, Aventura, Plataformas, Metroidvania... o dime «omitir»)';
    case 'notes':
      return '¿Quieres añadir alguna nota o comentario libre sobre el juego? Si no, dime «no» u «omitir».';
  }
}

export function buildNextReply(
  nextField: AssistantField | 'confirm',
  draft: AssistantDraft,
  extracted: ExtractedFields,
  hadUserMessage: boolean,
  wasInConfirm: boolean,
): string {
  if (nextField === 'confirm') {
    if (wasInConfirm && !hasAnyExtractedField(extracted) && hadUserMessage) {
      return 'No he detectado ningún cambio. Si todo está correcto, responde «sí» o «guardar» para añadirlo, o dime qué campo quieres modificar (por ejemplo, «cambia la historia a 5», «plataforma PS5» o «tipo RPG»).';
    }
    return buildSummaryReply(draft, wasInConfirm);
  }

  const question = getPromptForField(nextField);

  if (!hadUserMessage) {
    return question;
  }

  if (!hasAnyExtractedField(extracted)) {
    return `No he podido entender ese dato. ${question}`;
  }

  const acks: string[] = [];
  if (extracted.title) acks.push(`**${extracted.title}**`);
  if (extracted.gameplay !== undefined) acks.push(`Jugabilidad ${extracted.gameplay}/5`);
  if (extracted.story !== undefined) acks.push(`Historia ${extracted.story}/5`);
  if (extracted.music !== undefined) acks.push(`Música ${extracted.music}/5`);
  if (extracted.playedDate) acks.push(`fecha ${formatDateForSummary(extracted.playedDate)}`);
  if (extracted.platform) acks.push(`en **${extracted.platform}**`);
  if (extracted.genre) acks.push(`tipo **${extracted.genre}**`);

  if (acks.length === 0) {
    return question;
  }

  return `Anotado: ${acks.join(', ')}. ${question}`;
}
