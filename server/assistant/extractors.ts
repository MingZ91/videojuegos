import type { AssistantDraft, AssistantField } from '../../shared/types.js';
import {
  GENRE_PATTERNS,
  MONTH_REGEX_PART,
  NUMBER_WORDS,
  OTHER_CONSOLE_PATTERNS,
  PLATFORM_PATTERNS,
  SPANISH_MONTHS,
} from './dictionaries.js';

export interface ExtractedFields {
  title?: string;
  platform?: string;
  genre?: string;
  skipGenre?: boolean;
  playedDate?: string;
  gameplay?: number;
  story?: number;
  music?: number;
  notes?: string;
  skipNotes?: boolean;
  confirmSave?: boolean;
}

export interface GenreMatch {
  genre: string;
  matchedText: string;
}

export interface DateMatch {
  iso: string;
  matchedText: string;
}

export interface PlatformMatch {
  platform: string;
  matchedText: string;
}

export interface RatingsMatch {
  gameplay?: number;
  story?: number;
  music?: number;
  matchedSegments: string[];
}

export function stripAccents(value: string): string {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

export function normalizeText(value: string): string {
  return stripAccents(value).toLowerCase().trim();
}

export function isValidRating(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= 5;
}

export function clampRating(value: number): number {
  return Math.max(1, Math.min(5, Math.round(value)));
}

export function parseRatingToken(token: string): number | null {
  const norm = normalizeText(token);
  if (norm in NUMBER_WORDS) {
    return NUMBER_WORDS[norm];
  }
  const num = Number(norm);
  if (Number.isFinite(num)) {
    return clampRating(num);
  }
  return null;
}

export function formatIsoDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function buildValidIsoDate(year: number, month: number, day: number): string | null {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return null;
  if (year < 1970 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) return null;
  const check = new Date(year, month - 1, day);
  if (
    check.getFullYear() !== year ||
    check.getMonth() !== month - 1 ||
    check.getDate() !== day
  ) {
    return null;
  }
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function isValidIsoDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  return buildValidIsoDate(y, m, d) !== null;
}

export function normalizePlatformName(raw: string): string {
  const trimmed = raw.trim().replace(/^["'«]|["'».,;!?]+$/g, '').trim();
  if (!trimmed) return '';

  // Check specific older consoles before generic Xbox/PC/PlayStation matches
  for (const entry of OTHER_CONSOLE_PATTERNS) {
    if (entry.pattern.test(trimmed)) {
      return entry.label;
    }
  }
  for (const entry of PLATFORM_PATTERNS) {
    if (entry.pattern.test(trimmed)) {
      return entry.canonical;
    }
  }
  return trimmed;
}

export function matchKnownGenre(raw: string): string | null {
  const norm = normalizeText(raw);
  for (const entry of GENRE_PATTERNS) {
    if (entry.pattern.test(norm)) {
      return entry.canonical;
    }
  }
  return null;
}

export function normalizeGenreName(raw: string): string {
  const trimmed = raw
    .trim()
    .replace(
      /^(?:es\s+(?:un|una)\s+|un\s+|una\s+|de\s+|g[eé]nero\s*:?\s*|tipo(?:\s+de\s+juego)?\s*:?\s*)+/i,
      '',
    )
    .replace(/^["'«“]+|["'»”.,;!?]+$/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
  if (!trimmed) return '';

  const known = matchKnownGenre(trimmed);
  if (known) return known;
  return trimmed;
}

const COMMON_SKIP_PHRASES = [
  'no',
  'nada',
  'ninguna',
  'ninguno',
  'omitir',
  'saltar',
  'paso',
  'nope',
  'nah',
  'no gracias',
  'dejar vacio',
  'vacio',
  '-',
];

const GENRE_SKIP_EXTRA = ['sin tipo', 'sin genero'];
const NOTES_SKIP_EXTRA = [
  'sin notas',
  'sin nota',
  'sin comentarios',
  'nada mas',
  'ninguna nota',
];

export function isNegativeOrSkip(
  message: string,
  field?: 'genre' | 'notes',
): boolean {
  const norm = normalizeText(message).replace(/[.,!?;:]+$/g, '').trim();
  const skipSet = new Set(COMMON_SKIP_PHRASES);
  if (field === 'genre' || field === undefined) {
    for (const phrase of GENRE_SKIP_EXTRA) skipSet.add(phrase);
  }
  if (field === 'notes' || field === undefined) {
    for (const phrase of NOTES_SKIP_EXTRA) skipSet.add(phrase);
  }
  return skipSet.has(norm);
}

export function isConfirmationMessage(message: string): boolean {
  const norm = normalizeText(message).replace(/[.,!?;:]+$/g, '').replace(/\s+/g, ' ').trim();
  const confirmSet = new Set([
    'si',
    'confirmar',
    'confirmo',
    'confirmalo',
    'anadir',
    'anadelo',
    'guardar',
    'guardalo',
    'vale',
    'ok',
    'okay',
    'adelante',
    'perfecto',
    'hecho',
    'dale',
    'claro',
    'correcto',
    'listo',
    'todo bien',
    'si guardar',
    'si, guardar',
    'si guardalo',
    'si, guardalo',
    'si anadir',
    'si, anadir',
    'si anadelo',
    'si, anadelo',
    'si confirmar',
    'si, confirmar',
    'si confirmalo',
    'si, confirmalo',
    'si por favor',
    'si, por favor',
    'guardar juego',
    'anadir juego',
  ]);
  return confirmSet.has(norm);
}

function isPureGreeting(message: string): boolean {
  const norm = normalizeText(message).replace(/[.,!?;:]+$/g, '').trim();
  return /^(hola|buenas|hey|hi|hello|buenos dias|buenas tardes|buenas noches|que tal)$/.test(norm);
}

export function cleanTitleString(raw: string): string {
  let text = raw.trim();

  // Strip leading greetings
  text = text.replace(
    /^(?:hola|buenas|hey|buenos\s+d[ií]as|buenas\s+tardes|buenas\s+noches)[,!.\s]+/i,
    '',
  );

  // Strip common conversational prefixes
  const prefixPatterns = [
    /^(?:quiero\s+(?:registrar|a[nñ]adir|guardar|apuntar)(?:\s+el\s+(?:video)?juego)?)\s+/i,
    /^(?:registra|a[nñ]ade|guarda|apunta)(?:\s+el\s+(?:video)?juego)?\s+/i,
    /^(?:he\s+jugado|jugu[eé]|estuve\s+jugando|acabo\s+de\s+jugar|acabo\s+de\s+terminar|termin[eé]|me\s+pas[eé])\s+(?:a\s+|al\s+)?/i,
    /^(?:el\s+(?:video)?juego\s+es|el\s+t[ií]tulo\s+es|se\s+llama)\s+/i,
    /^(?:t[ií]tulo|juego)\s*:\s*/i,
  ];

  for (const pattern of prefixPatterns) {
    text = text.replace(pattern, '').trim();
  }

  // Trim surrounding quotes and trailing punctuation
  text = text
    .replace(/^["'«“]+|["'»”]+$/g, '')
    .replace(/[,;:.]+$/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();

  return text;
}

export function extractGenre(
  message: string,
  expectedField: AssistantField | 'confirm',
): GenreMatch | null {
  // Explicit correction or key-value: "cambia el género a RPG", "género: Metroidvania", "tipo: Acción"
  const explicitStrict =
    /(?:cambia(?:r)?\s+(?:el\s+)?(?:g[eé]nero|tipo(?:\s+de\s+juego)?)\s+(?:a|por)\s+|(?:g[eé]nero|tipo(?:\s+de\s+juego)?)\s*[:=]\s*|(?:g[eé]nero|tipo(?:\s+de\s+juego)?)\s+es\s+|de\s+(?:g[eé]nero|tipo)\s+)([^,.;\n]+)/i.exec(
      message,
    );
  if (explicitStrict) {
    const cleaned = normalizeGenreName(explicitStrict[1]);
    if (cleaned) return { genre: cleaned, matchedText: explicitStrict[0] };
  }

  // Bare prefix: "tipo RPG", "género metroidvania" (always accepted in confirm/genre, or if known genre elsewhere)
  const explicitBare =
    /\b(?:g[eé]nero|tipo(?:\s+de\s+juego)?)\s+([^,.;\n]+)/i.exec(message);
  if (explicitBare) {
    const candidateRaw = explicitBare[1].trim();
    const known = matchKnownGenre(candidateRaw);
    if (known) {
      return { genre: known, matchedText: explicitBare[0] };
    }
    if (expectedField === 'genre' || expectedField === 'confirm') {
      const cleaned = normalizeGenreName(candidateRaw);
      if (cleaned && cleaned.length <= 60) {
        return { genre: cleaned, matchedText: explicitBare[0] };
      }
    }
  }

  // When explicitly answering the genre prompt, accept known genres or clean user text
  if (expectedField === 'genre') {
    const cleaned = normalizeGenreName(message);
    if (cleaned.length >= 2 && cleaned.length <= 60) {
      return { genre: cleaned, matchedText: message };
    }
  }

  return null;
}

export function extractPlayedDate(message: string, now = new Date()): DateMatch | null {
  const norm = normalizeText(message);

  // Relative dates
  const anteayer = /\b(anteayer|antier)\b/i.exec(norm);
  if (anteayer) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 2);
    return { iso: formatIsoDate(d), matchedText: anteayer[0] };
  }
  const ayer = /\bayer\b/i.exec(norm);
  if (ayer) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
    return { iso: formatIsoDate(d), matchedText: ayer[0] };
  }
  const hoy = /\bhoy\b/i.exec(norm);
  if (hoy) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    return { iso: formatIsoDate(d), matchedText: hoy[0] };
  }

  // ISO YYYY-MM-DD
  const isoMatch = /\b(\d{4})-(\d{1,2})-(\d{1,2})\b/.exec(message);
  if (isoMatch) {
    const iso = buildValidIsoDate(Number(isoMatch[1]), Number(isoMatch[2]), Number(isoMatch[3]));
    if (iso) return { iso, matchedText: isoMatch[0] };
  }

  // DD/MM/YYYY or DD-MM-YYYY or DD.MM.YYYY
  const dmyMatch = /\b(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{4})\b/.exec(message);
  if (dmyMatch) {
    const iso = buildValidIsoDate(Number(dmyMatch[3]), Number(dmyMatch[2]), Number(dmyMatch[1]));
    if (iso) return { iso, matchedText: dmyMatch[0] };
  }

  // Spanish "15 de marzo de 2026" or "15 marzo 2026"
  const fullEsRegex = new RegExp(
    `\\b(\\d{1,2})\\s*(?:de\\s+)?(${MONTH_REGEX_PART})\\s*(?:de\\s+|del\\s+)?(\\d{4})\\b`,
    'i',
  );
  const fullEsMatch = fullEsRegex.exec(norm);
  if (fullEsMatch) {
    const month = SPANISH_MONTHS[fullEsMatch[2].toLowerCase()];
    const iso = buildValidIsoDate(Number(fullEsMatch[3]), month, Number(fullEsMatch[1]));
    if (iso) return { iso, matchedText: fullEsMatch[0] };
  }

  // Spanish "marzo 2026" or "marzo de 2026" -> day 01
  const monthYearRegex = new RegExp(
    `\\b(${MONTH_REGEX_PART})\\s*(?:de\\s+|del\\s+)?(\\d{4})\\b`,
    'i',
  );
  const monthYearMatch = monthYearRegex.exec(norm);
  if (monthYearMatch) {
    const month = SPANISH_MONTHS[monthYearMatch[1].toLowerCase()];
    const iso = buildValidIsoDate(Number(monthYearMatch[2]), month, 1);
    if (iso) return { iso, matchedText: monthYearMatch[0] };
  }

  // Spanish "15 de marzo" (assume current year)
  const dayMonthRegex = new RegExp(`\\b(\\d{1,2})\\s+(?:de\\s+)?(${MONTH_REGEX_PART})\\b`, 'i');
  const dayMonthMatch = dayMonthRegex.exec(norm);
  if (dayMonthMatch) {
    const month = SPANISH_MONTHS[dayMonthMatch[2].toLowerCase()];
    const iso = buildValidIsoDate(now.getFullYear(), month, Number(dayMonthMatch[1]));
    if (iso) return { iso, matchedText: dayMonthMatch[0] };
  }

  return null;
}

export function extractPlatform(
  message: string,
  expectedField: AssistantField | 'confirm',
): PlatformMatch | null {
  // Explicit prefix: "plataforma: PS5", "consola Nintendo 3DS", "cambia la plataforma a PC"
  const explicitMatch =
    /(?:cambia(?:r)?\s+(?:la\s+)?(?:plataforma|consola)\s+(?:a|por)\s+|(?:plataforma|consola)\s*[:=]\s*|en\s+(?:la\s+)?(?:plataforma|consola)\s+)([^,.;\n]+)/i.exec(
      message,
    );
  if (explicitMatch) {
    const cleaned = normalizePlatformName(explicitMatch[1]);
    if (cleaned) return { platform: cleaned, matchedText: explicitMatch[0] };
  }

  const contextualPrefix =
    '\\b(?:(?:en|para)\\s+(?:la\\s+|el\\s+|mi\\s+)?|(?:plataforma|consola)\\s*[:=]\\s*)';

  // Specific older consoles first (e.g. PS2, Xbox 360, Nintendo 3DS, GameCube)
  for (const entry of OTHER_CONSOLE_PATTERNS) {
    const pattern =
      expectedField === 'title'
        ? new RegExp(`${contextualPrefix}${entry.pattern.source}`, 'i')
        : entry.pattern;
    const m = pattern.exec(message);
    if (m) {
      return { platform: entry.label, matchedText: m[0] };
    }
  }

  // Standard platforms
  for (const entry of PLATFORM_PATTERNS) {
    const pattern =
      expectedField === 'title'
        ? new RegExp(`${contextualPrefix}${entry.pattern.source}`, 'i')
        : entry.pattern;
    const m = pattern.exec(message);
    if (m) {
      return { platform: entry.canonical, matchedText: m[0] };
    }
  }

  // When we are explicitly asking for platform, accept any clean custom console name
  if (expectedField === 'platform') {
    const cleaned = message
      .trim()
      .replace(
        /^(?:lo\s+jugu[eé]\s+en|jugu[eé]\s+en|en\s+la|en\s+el|en|plataforma\s*:?|consola\s*:?|la\s+plataforma\s+es)\s+/i,
        '',
      )
      .replace(/^["'«]|["'».,;!?]+$/g, '')
      .trim();
    if (cleaned.length >= 2 && cleaned.length <= 60) {
      return { platform: normalizePlatformName(cleaned), matchedText: message };
    }
  }

  return null;
}

export function extractRatings(
  message: string,
  expectedField: AssistantField | 'confirm',
  currentRatings: AssistantDraft['ratings'],
): RatingsMatch {
  const result: RatingsMatch = { matchedSegments: [] };
  const norm = normalizeText(message);
  const valPattern = '(?:[1-9]|10|0|uno|una|un|dos|tres|cuatro|cinco)';

  const aspectSpecs: Array<{ key: 'gameplay' | 'story' | 'music'; regexPart: string }> = [
    { key: 'gameplay', regexPart: 'jugabilidad|gameplay|controles?|mecanicas?' },
    { key: 'story', regexPart: 'historia|narrativa|trama|guion|story' },
    { key: 'music', regexPart: 'musica|banda\\s*sonora|ost|bso|sonido|audio|music' },
  ];

  const allAspectsRegex = aspectSpecs.map((s) => s.regexPart).join('|');
  const usedRanges: Array<[number, number]> = [];
  const overlapsUsed = (start: number, end: number): boolean =>
    usedRanges.some(([s, e]) => start < e && end > s);

  // Pass 1: prioritize aspect-first matches (e.g. "jugabilidad 4", "pon la historia en 5")
  for (const spec of aspectSpecs) {
    const aspectFirst = new RegExp(
      `\\b(?:${spec.regexPart})\\b\\s*(?:[:=]|es|con|de|a|en|un|una|le\\s+doy(?:\\s+un)?)?\\s*(${valPattern})(?!\\s*(?:estrellas?|\\/\\s*5|de\\s*5)?\\s+(?:en|para|de|a)\\s+(?:la\\s+|el\\s+)?(?:${allAspectsRegex})\\b)(?:\\s*(?:estrellas?|\\/\\s*5|de\\s*5))?\\b`,
      'i',
    );
    const m = aspectFirst.exec(norm);
    if (m) {
      const parsed = parseRatingToken(m[1]);
      if (parsed !== null) {
        result[spec.key] = parsed;
        result.matchedSegments.push(m[0]);
        usedRanges.push([m.index, m.index + m[0].length]);
      }
    }
  }

  // Pass 2: value-first fallback only for aspects not matched by aspectFirst
  // Requires either an explicit preposition ("5 en jugabilidad") or start/clear separator (", 5 jugabilidad")
  for (const spec of aspectSpecs) {
    if (result[spec.key] !== undefined) continue;

    const valueFirstWithPrep = new RegExp(
      `\\b((?:un\\s+|una\\s+)?(${valPattern})(?:\\s*(?:estrellas?|\\/\\s*5|de\\s*5))?\\s+(?:en|para|de|a)\\s+(?:la\\s+|el\\s+)?(?:${spec.regexPart})\\b)`,
      'i',
    );
    const valueFirstBare = new RegExp(
      `(?:^|[,;.:/\\-]\\s*|\\b(?:y|con)\\s+)((?:un\\s+|una\\s+)?(${valPattern})(?:\\s*(?:estrellas?|\\/\\s*5|de\\s*5))?\\s+(?:la\\s+|el\\s+)?(?:${spec.regexPart})\\b)`,
      'i',
    );

    for (const regex of [valueFirstWithPrep, valueFirstBare]) {
      const m = regex.exec(norm);
      if (m) {
        const segment = m[1];
        const segStart = m.index + m[0].indexOf(segment);
        const segEnd = segStart + segment.length;
        if (overlapsUsed(segStart, segEnd)) continue;

        const parsed = parseRatingToken(m[2]);
        if (parsed !== null) {
          result[spec.key] = parsed;
          result.matchedSegments.push(segment);
          usedRanges.push([segStart, segEnd]);
          break;
        }
      }
    }
  }

  const foundNamed =
    result.gameplay !== undefined || result.story !== undefined || result.music !== undefined;
  if (foundNamed) {
    return result;
  }

  // Triple positional ratings: "5, 4, 5" | "5 4 5" | "5, 4 y 5" | "5 / 4 / 5"
  const ratingFieldExpected =
    expectedField === 'gameplay' || expectedField === 'story' || expectedField === 'music';
  const noRatingsYet =
    !isValidRating(currentRatings?.gameplay) &&
    !isValidRating(currentRatings?.story) &&
    !isValidRating(currentRatings?.music);

  const singleToken = '(?:[1-5]|uno|una|dos|tres|cuatro|cinco)';
  const exactTripleRegex = new RegExp(
    `^\\s*(${singleToken})\\s*(?:,|\\/|\\s+|-)\\s*(${singleToken})\\s*(?:,|\\/|\\s+y\\s+|\\s+|-)\\s*(${singleToken})\\s*[.,!]?\\s*$`,
    'i',
  );
  const embeddedTripleRegex = new RegExp(
    `(?:^|\\s)(${singleToken})\\s*(?:,|\\/|\\s+|-)\\s*(${singleToken})\\s*(?:,|\\/|\\s+y\\s+|\\s+|-)\\s*(${singleToken})(?:\\s|$|[.,!])`,
    'i',
  );

  if (ratingFieldExpected || (noRatingsYet && exactTripleRegex.test(norm))) {
    const triple = (ratingFieldExpected ? embeddedTripleRegex : exactTripleRegex).exec(norm);
    if (triple) {
      const g = parseRatingToken(triple[1]);
      const s = parseRatingToken(triple[2]);
      const m = parseRatingToken(triple[3]);
      if (g !== null && s !== null && m !== null) {
        result.gameplay = g;
        result.story = s;
        result.music = m;
        result.matchedSegments.push(triple[0].trim());
        return result;
      }
    }
  }

  // Single rating when answering a specific rating question
  if (ratingFieldExpected) {
    // Match "5", "4 estrellas", "un 5", "le doy un 4", "5/5", "cuatro"
    const singleRegex = /\b([1-5]|uno|una|dos|tres|cuatro|cinco)(?:\s*(?:estrellas?|\/\s*5|de\s*5))?\b/i;
    const single = singleRegex.exec(norm);
    if (single) {
      const parsed = parseRatingToken(single[1]);
      if (parsed !== null) {
        result[expectedField] = parsed;
        result.matchedSegments.push(single[0]);
      }
    }
  }

  return result;
}

export function extractExplicitNotes(message: string): string | null {
  const m =
    /(?:cambia(?:r)?\s+(?:las?\s+)?(?:notas?|comentarios?)\s+(?:a|por)\s+|(?:notas?|comentarios?)\s*:\s*)(.+)$/i.exec(
      message.trim(),
    );
  if (m && m[1].trim()) {
    return m[1].trim();
  }
  return null;
}

export function extractTitle(
  message: string,
  expectedField: AssistantField | 'confirm',
  strippedClauses: string[],
): string | null {
  // Explicit title prefix or correction
  const explicit =
    /(?:cambia(?:r)?\s+(?:el\s+)?(?:t[ií]tulo|nombre|juego)\s+(?:a|por)\s+|(?:t[ií]tulo|juego)\s*:\s*)([^,\n;]+)/i.exec(
      message,
    );
  if (explicit) {
    const candidate = cleanTitleString(explicit[1]);
    if (candidate) return candidate;
  }

  if (expectedField !== 'title') return null;
  if (isPureGreeting(message)) return null;

  let working = message.trim();

  // Remove already-extracted date/platform/rating clauses from the end/middle so multi-field
  // messages like "He jugado a Hollow Knight en Switch ayer, 5 en jugabilidad..." leave "Hollow Knight"
  for (const clause of strippedClauses) {
    if (!clause) continue;
    const escaped = clause.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    working = working.replace(
      new RegExp(`(?:\\s*(?:,|\\by\\b|\\ben\\b|\\bel\\b|\\bcon\\b)\\s*)?${escaped}`, 'ig'),
      ' ',
    );
  }

  // Strip trailing "en" / "el" / "con" / punctuation left over after removing clauses
  working = working.replace(/\s+(?:en|el|la|con|de|y)\s*$/i, '').trim();

  const cleaned = cleanTitleString(working);
  return cleaned || null;
}

export function hasAnyExtractedField(fields: ExtractedFields): boolean {
  return (
    fields.title !== undefined ||
    fields.platform !== undefined ||
    fields.genre !== undefined ||
    fields.skipGenre === true ||
    fields.playedDate !== undefined ||
    fields.gameplay !== undefined ||
    fields.story !== undefined ||
    fields.music !== undefined ||
    fields.notes !== undefined ||
    fields.skipNotes === true ||
    fields.confirmSave === true
  );
}

export function extractFieldsLocally(
  message: string,
  expectedField: AssistantField | 'confirm',
  currentDraft: AssistantDraft,
): ExtractedFields {
  const extracted: ExtractedFields = {};
  const trimmed = message.trim();
  if (!trimmed) return extracted;

  // Confirmation phase
  if (expectedField === 'confirm') {
    if (isConfirmationMessage(trimmed)) {
      extracted.confirmSave = true;
      return extracted;
    }
  }

  // Notes / genre phases (unless user explicitly says "cambia..." to fix an earlier field)
  const isExplicitCorrection = /^(?:cambia|cambiar|corrige|corregir|modifica|modificar)\b/i.test(
    normalizeText(trimmed),
  );
  if (expectedField === 'genre' && !isExplicitCorrection) {
    if (isNegativeOrSkip(trimmed, 'genre')) {
      extracted.skipGenre = true;
      return extracted;
    }
    const genreMatch = extractGenre(trimmed, 'genre');
    if (genreMatch) {
      extracted.genre = genreMatch.genre;
      return extracted;
    }
  }
  if (expectedField === 'notes' && !isExplicitCorrection) {
    if (isNegativeOrSkip(trimmed, 'notes')) {
      extracted.skipNotes = true;
      return extracted;
    }
    const explicitNotes = extractExplicitNotes(trimmed);
    extracted.notes = explicitNotes ?? trimmed;
    return extracted;
  }

  const strippedClauses: string[] = [];

  // 1. Explicit notes (or clearing notes in confirm phase)
  const explicitNotes = extractExplicitNotes(trimmed);
  if (explicitNotes !== null) {
    extracted.notes = explicitNotes;
    strippedClauses.push(explicitNotes);
  } else if (expectedField === 'confirm') {
    const clearNotesMatch =
      /\b(?:sin\s+(?:notas?|comentarios?)|(?:borra|borrar|quita|quitar|elimina|eliminar|limpia|limpiar)\s+(?:las?\s+)?(?:notas?|comentarios?)|deja(?:r)?\s+(?:las?\s+)?(?:notas?|comentarios?)\s+(?:en\s+blanco|vaci[ao]s?))\b/i.exec(
        normalizeText(trimmed),
      );
    if (clearNotesMatch) {
      extracted.skipNotes = true;
      strippedClauses.push(clearNotesMatch[0]);
    }
  }

  // 1b. Genre (explicit mention or clearing genre in confirm phase)
  const genreMatch = extractGenre(trimmed, expectedField);
  if (genreMatch) {
    extracted.genre = genreMatch.genre;
    strippedClauses.push(genreMatch.matchedText);
  } else if (expectedField === 'confirm') {
    const clearGenreMatch =
      /\b(?:sin\s+(?:tipo|genero)|(?:borra|borrar|quita|quitar|elimina|eliminar|limpia|limpiar)\s+(?:el\s+)?(?:tipo|genero)(?:\s+de\s+juego)?)\b/i.exec(
        normalizeText(trimmed),
      );
    if (clearGenreMatch) {
      extracted.skipGenre = true;
      strippedClauses.push(clearGenreMatch[0]);
    }
  }

  // 2. Date
  const dateMatch = extractPlayedDate(trimmed);
  if (dateMatch) {
    extracted.playedDate = dateMatch.iso;
    strippedClauses.push(dateMatch.matchedText);
  }

  // 3. Platform
  const platformMatch = extractPlatform(trimmed, expectedField);
  if (platformMatch) {
    extracted.platform = platformMatch.platform;
    strippedClauses.push(platformMatch.matchedText);
  }

  // 4. Ratings (remove matched date & platform first so numbers like PS5 or 15/03/2026 don't confuse ratings)
  let textForRatings = trimmed;
  if (dateMatch) {
    const escaped = dateMatch.matchedText.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    textForRatings = textForRatings.replace(new RegExp(escaped, 'ig'), ' ');
  }
  if (platformMatch && expectedField !== 'platform') {
    const escaped = platformMatch.matchedText.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    textForRatings = textForRatings.replace(new RegExp(escaped, 'ig'), ' ');
  }

  const ratingsMatch = extractRatings(textForRatings, expectedField, currentDraft.ratings);
  if (ratingsMatch.gameplay !== undefined) extracted.gameplay = ratingsMatch.gameplay;
  if (ratingsMatch.story !== undefined) extracted.story = ratingsMatch.story;
  if (ratingsMatch.music !== undefined) extracted.music = ratingsMatch.music;
  strippedClauses.push(...ratingsMatch.matchedSegments);

  // 5. Title
  const title = extractTitle(trimmed, expectedField, strippedClauses);
  if (title) {
    extracted.title = title;
  }

  return extracted;
}
