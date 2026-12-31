import { searchGameCovers, type CoverCandidate } from './coverSearch.js';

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

const LLM_TIMEOUT_MS = 6000;

const FIELD_ORDER: AssistantField[] = [
  'title',
  'gameplay',
  'story',
  'music',
  'playedDate',
  'platform',
  'genre',
  'notes',
];

const NUMBER_WORDS: Record<string, number> = {
  uno: 1,
  una: 1,
  un: 1,
  dos: 2,
  tres: 3,
  cuatro: 4,
  cinco: 5,
};

const SPANISH_MONTHS: Record<string, number> = {
  enero: 1,
  febrero: 2,
  marzo: 3,
  abril: 4,
  mayo: 5,
  junio: 6,
  julio: 7,
  agosto: 8,
  septiembre: 9,
  setiembre: 9,
  octubre: 10,
  noviembre: 11,
  diciembre: 12,
};

const MONTH_REGEX_PART = Object.keys(SPANISH_MONTHS).join('|');

const PLATFORM_PATTERNS: Array<{ pattern: RegExp; canonical: string }> = [
  { pattern: /\b(?:steam\s*deck|steamdeck)\b/i, canonical: 'Steam Deck' },
  { pattern: /\b(?:playstation\s*5|ps\s*5|ps5)\b/i, canonical: 'PlayStation 5' },
  { pattern: /\b(?:playstation\s*4|ps\s*4|ps4)\b/i, canonical: 'PlayStation 4' },
  {
    pattern: /\b(?:xbox\s*series\s*[xs](?:\s*\/\s*[xs])?|xbox\s*series|xbox)\b/i,
    canonical: 'Xbox Series X/S',
  },
  { pattern: /\b(?:nintendo\s*switch\s*2|switch\s*2|ns\s*2)\b/i, canonical: 'Nintendo Switch 2' },
  { pattern: /\b(?:nintendo\s*switch|switch)\b/i, canonical: 'Nintendo Switch' },
  { pattern: /\b(?:pc|ordenador|computadora|windows|mac|linux|steam)\b/i, canonical: 'PC' },
  { pattern: /\b(?:retro)\b/i, canonical: 'Retro' },
];

const OTHER_CONSOLE_PATTERNS: Array<{ pattern: RegExp; label: string }> = [
  { pattern: /\b(?:nintendo\s*3ds|3ds)\b/i, label: 'Nintendo 3DS' },
  { pattern: /\b(?:nintendo\s*ds|nds)\b/i, label: 'Nintendo DS' },
  { pattern: /\b(?:nintendo\s*64|n64)\b/i, label: 'Nintendo 64' },
  { pattern: /\b(?:game\s*cube|gamecube)\b/i, label: 'GameCube' },
  { pattern: /\b(?:wii\s*u)\b/i, label: 'Wii U' },
  { pattern: /\b(?:wii)\b/i, label: 'Wii' },
  { pattern: /\b(?:playstation\s*3|ps\s*3|ps3)\b/i, label: 'PS3' },
  { pattern: /\b(?:playstation\s*2|ps\s*2|ps2)\b/i, label: 'PS2' },
  { pattern: /\b(?:playstation\s*1|ps\s*1|ps1|psx)\b/i, label: 'PS1' },
  { pattern: /\b(?:ps\s*vita|vita)\b/i, label: 'PS Vita' },
  { pattern: /\b(?:psp)\b/i, label: 'PSP' },
  { pattern: /\b(?:xbox\s*360)\b/i, label: 'Xbox 360' },
  { pattern: /\b(?:xbox\s*one)\b/i, label: 'Xbox One' },
  { pattern: /\b(?:game\s*boy\s*advance|gba)\b/i, label: 'Game Boy Advance' },
  { pattern: /\b(?:game\s*boy|gb)\b/i, label: 'Game Boy' },
  { pattern: /\b(?:snes|super\s*nintendo)\b/i, label: 'SNES' },
  { pattern: /\b(?:nes)\b/i, label: 'NES' },
  { pattern: /\b(?:mega\s*drive|sega\s*genesis)\b/i, label: 'Mega Drive' },
  { pattern: /\b(?:dreamcast)\b/i, label: 'Dreamcast' },
];

const GENRE_PATTERNS: Array<{ pattern: RegExp; canonical: string }> = [
  { pattern: /\b(?:mundo\s*abierto|open\s*world|sandbox)\b/i, canonical: 'Mundo abierto' },
  { pattern: /\b(?:metroidvania)\b/i, canonical: 'Metroidvania' },
  { pattern: /\b(?:roguelike|roguelite)\b/i, canonical: 'Roguelike' },
  { pattern: /\b(?:plataformas?|platformer)\b/i, canonical: 'Plataformas' },
  { pattern: /\b(?:jrpg|arpg|rpg|juegos?\s+de\s+rol|rol)\b/i, canonical: 'RPG' },
  { pattern: /\b(?:shooter|fps|tps|disparos)\b/i, canonical: 'Shooter' },
  { pattern: /\b(?:estrategia|strategy|rts|t[aá]ctico)\b/i, canonical: 'Estrategia' },
  { pattern: /\b(?:survival\s*horror|terror|horror)\b/i, canonical: 'Terror' },
  { pattern: /\b(?:puzles?|puzzles?|rompecabezas)\b/i, canonical: 'Puzle' },
  { pattern: /\b(?:simulaci[oó]n|simulacion|simulation|simulador)\b/i, canonical: 'Simulación' },
  { pattern: /\b(?:deportes?|sports?)\b/i, canonical: 'Deportes' },
  { pattern: /\b(?:conducci[oó]n|conduccion|carreras|racing)\b/i, canonical: 'Conducción' },
  { pattern: /\b(?:indie)\b/i, canonical: 'Indie' },
  { pattern: /\b(?:aventura|adventure)\b/i, canonical: 'Aventura' },
  { pattern: /\b(?:acci[oó]n|accion|action)\b/i, canonical: 'Acción' },
];

function stripAccents(value: string): string {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

function normalizeText(value: string): string {
  return stripAccents(value).toLowerCase().trim();
}

function isValidRating(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= 5;
}

function clampRating(value: number): number {
  return Math.max(1, Math.min(5, Math.round(value)));
}

function parseRatingToken(token: string): number | null {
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

function formatIsoDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function buildValidIsoDate(year: number, month: number, day: number): string | null {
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

function isValidIsoDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  return buildValidIsoDate(y, m, d) !== null;
}

function sanitizeDraft(input?: AssistantDraft): AssistantDraft {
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

function getMissingFields(draft: AssistantDraft): AssistantField[] {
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

function normalizePlatformName(raw: string): string {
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

function matchKnownGenre(raw: string): string | null {
  const norm = normalizeText(raw);
  for (const entry of GENRE_PATTERNS) {
    if (entry.pattern.test(norm)) {
      return entry.canonical;
    }
  }
  return null;
}

function normalizeGenreName(raw: string): string {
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

function isSkipGenreMessage(message: string): boolean {
  const norm = normalizeText(message).replace(/[.,!?;:]+$/g, '').trim();
  const skipSet = new Set([
    'no',
    'omitir',
    'saltar',
    'ninguno',
    'ninguna',
    'paso',
    'sin tipo',
    'sin genero',
    'nada',
    'nope',
    'nah',
    'no gracias',
    'dejar vacio',
    'vacio',
    '-',
  ]);
  return skipSet.has(norm);
}

interface GenreMatch {
  genre: string;
  matchedText: string;
}

function extractGenre(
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

interface DateMatch {
  iso: string;
  matchedText: string;
}

function extractPlayedDate(message: string, now = new Date()): DateMatch | null {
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

interface PlatformMatch {
  platform: string;
  matchedText: string;
}

function extractPlatform(message: string, expectedField: AssistantField | 'confirm'): PlatformMatch | null {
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

interface RatingsMatch {
  gameplay?: number;
  story?: number;
  music?: number;
  matchedSegments: string[];
}

function extractRatings(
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

function extractExplicitNotes(message: string): string | null {
  const m =
    /(?:cambia(?:r)?\s+(?:las?\s+)?(?:notas?|comentarios?)\s+(?:a|por)\s+|(?:notas?|comentarios?)\s*:\s*)(.+)$/i.exec(
      message.trim(),
    );
  if (m && m[1].trim()) {
    return m[1].trim();
  }
  return null;
}

function isSkipNotesMessage(message: string): boolean {
  const norm = normalizeText(message).replace(/[.,!?;:]+$/g, '').trim();
  const skipSet = new Set([
    'no',
    'nada',
    'ninguna',
    'ninguno',
    'omitir',
    'saltar',
    'paso',
    'sin notas',
    'sin nota',
    'sin comentarios',
    'nope',
    'nah',
    'no gracias',
    'nada mas',
    'ninguna nota',
    'dejar vacio',
    'vacio',
    '-',
  ]);
  return skipSet.has(norm);
}

function isConfirmationMessage(message: string): boolean {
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

function extractTitle(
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

function cleanTitleString(raw: string): string {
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

interface ExtractedFields {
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

function extractFieldsLocally(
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
    if (isSkipGenreMessage(trimmed)) {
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
    if (isSkipNotesMessage(trimmed)) {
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

function buildLlmPrompt(
  userMessage: string,
  expectedField: AssistantField | 'confirm',
  currentDraft: AssistantDraft,
  todayIso: string,
): string {
  return [
    'Eres un extractor estricto de datos para registrar un videojuego en español.',
    `Fecha actual del servidor: ${todayIso}.`,
    `Campo que se acaba de preguntar al usuario: "${expectedField}".`,
    `Borrador actual: ${JSON.stringify(currentDraft)}.`,
    `Mensaje del usuario: ${JSON.stringify(userMessage)}.`,
    'Devuelve EXCLUSIVAMENTE un objeto JSON válido (sin texto adicional ni bloques markdown) con estas claves:',
    '{"title": string|null, "platform": string|null, "genre": string|null, "skipGenre": boolean, "playedDate": "YYYY-MM-DD"|null, "gameplay": 1..5|null, "story": 1..5|null, "music": 1..5|null, "notes": string|null, "skipNotes": boolean, "confirmSave": boolean}',
    'Reglas:',
    '- Solo rellena los campos que el usuario menciona o responde en este mensaje; pon null en el resto.',
    '- Normaliza plataformas habituales a: PC, PlayStation 5, PlayStation 4, Xbox Series X/S, Nintendo Switch 2, Nintendo Switch, Steam Deck, Retro; si indica otra consola, conserva su nombre limpio.',
    '- Normaliza géneros habituales a: Acción, Aventura, RPG, Metroidvania, Plataformas, Roguelike, Shooter, Estrategia, Terror, Puzle, Simulación, Deportes, Conducción, Indie, Mundo abierto; si indica otro género, conserva su texto limpio.',
    '- Si expectedField es "genre" y el usuario dice no/omitir/saltar/ninguno/paso/sin tipo/sin genero, pon skipGenre: true.',
    '- Normaliza fechas relativas ("hoy", "ayer", "anteayer") usando la fecha actual en formato YYYY-MM-DD.',
    '- Valoraciones deben ser enteros de 1 a 5.',
    '- Si expectedField es "notes" y el usuario dice no/nada/omitir/saltar, pon skipNotes: true.',
    '- Si expectedField es "confirm" y el usuario confirma (sí, guardar, añadir, vale, ok) sin pedir cambios, pon confirmSave: true.',
  ].join('\n');
}

function parseLlmJson(rawText: string): ExtractedFields | null {
  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    return null;
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
  const obj = parsed as Record<string, unknown>;
  const result: ExtractedFields = {};

  if (typeof obj.title === 'string' && obj.title.trim()) {
    result.title = cleanTitleString(obj.title);
  }
  if (typeof obj.platform === 'string' && obj.platform.trim()) {
    result.platform = normalizePlatformName(obj.platform);
  }
  if (typeof obj.genre === 'string' && obj.genre.trim()) {
    result.genre = normalizeGenreName(obj.genre);
  }
  if (obj.skipGenre === true) {
    result.skipGenre = true;
  }
  if (isValidIsoDate(obj.playedDate)) {
    result.playedDate = obj.playedDate;
  }
  if (typeof obj.gameplay === 'number' && Number.isFinite(obj.gameplay)) {
    result.gameplay = clampRating(obj.gameplay);
  }
  if (typeof obj.story === 'number' && Number.isFinite(obj.story)) {
    result.story = clampRating(obj.story);
  }
  if (typeof obj.music === 'number' && Number.isFinite(obj.music)) {
    result.music = clampRating(obj.music);
  }
  if (typeof obj.notes === 'string' && obj.notes.trim()) {
    result.notes = obj.notes.trim();
  }
  if (obj.skipNotes === true) {
    result.skipNotes = true;
  }
  if (obj.confirmSave === true) {
    result.confirmSave = true;
  }

  return result;
}

async function fetchJsonWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs = LLM_TIMEOUT_MS,
): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...init, signal: controller.signal });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function tryExtractWithOllama(
  prompt: string,
  ollamaUrl: string,
): Promise<ExtractedFields | null> {
  const base = ollamaUrl.replace(/\/+$/, '');
  const model = process.env.OLLAMA_MODEL || 'llama3.2';
  const data = (await fetchJsonWithTimeout(`${base}/api/generate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model,
      prompt,
      format: 'json',
      stream: false,
    }),
  })) as { response?: unknown } | null;

  if (!data || typeof data.response !== 'string') return null;
  return parseLlmJson(data.response);
}

async function tryExtractWithGemini(
  prompt: string,
  apiKey: string,
): Promise<ExtractedFields | null> {
  const model = process.env.GEMINI_MODEL || 'gemini-2.0-flash';
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const data = (await fetchJsonWithTimeout(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0,
        responseMimeType: 'application/json',
      },
    }),
  })) as {
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string }> };
    }>;
  } | null;

  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (typeof text !== 'string') return null;
  return parseLlmJson(text);
}

function hasAnyExtractedField(fields: ExtractedFields): boolean {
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

function mergeExtractedFields(draft: AssistantDraft, extracted: ExtractedFields): AssistantDraft {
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

function buildSummaryReply(draft: AssistantDraft, updatedInConfirm: boolean): string {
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

function getPromptForField(field: AssistantField): string {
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

function buildNextReply(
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

export function validateAssistantTurnRequest(
  body: unknown,
): { ok: true; data: AssistantTurnRequest } | { ok: false; error: string } {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { ok: false, error: 'El cuerpo de la petición debe ser un objeto JSON.' };
  }

  const raw = body as Record<string, unknown>;
  if (!Array.isArray(raw.messages)) {
    return { ok: false, error: 'El campo "messages" es obligatorio y debe ser un array.' };
  }

  const messages: AssistantMessage[] = [];
  for (const item of raw.messages) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      return { ok: false, error: 'Cada mensaje debe ser un objeto con "role" y "content".' };
    }
    const msg = item as Record<string, unknown>;
    if (msg.role !== 'assistant' && msg.role !== 'user') {
      return { ok: false, error: 'El campo "role" de cada mensaje debe ser "assistant" o "user".' };
    }
    if (typeof msg.content !== 'string') {
      return { ok: false, error: 'El campo "content" de cada mensaje debe ser una cadena de texto.' };
    }
    messages.push({ role: msg.role, content: msg.content });
  }

  if (raw.draft !== undefined && (typeof raw.draft !== 'object' || raw.draft === null || Array.isArray(raw.draft))) {
    return { ok: false, error: 'El campo "draft" debe ser un objeto si se proporciona.' };
  }

  return {
    ok: true,
    data: {
      messages,
      draft: raw.draft as AssistantDraft | undefined,
    },
  };
}

export async function processAssistantTurn(
  request: AssistantTurnRequest,
): Promise<AssistantTurnResponse> {
  const prevDraft = sanitizeDraft(request.draft);
  const prevMissing = getMissingFields(prevDraft);
  const expectedField: AssistantField | 'confirm' = prevMissing[0] ?? 'confirm';
  const wasReadyToSave = prevMissing.length === 0;

  const lastMessage = request.messages[request.messages.length - 1];
  const hasUserTurn = Boolean(lastMessage && lastMessage.role === 'user');
  const userText = hasUserTurn ? lastMessage.content.trim() : '';

  let mode: AssistantTurnResponse['mode'] = 'local';
  let extracted: ExtractedFields = {};

  if (hasUserTurn && userText.length > 0) {
    const todayIso = formatIsoDate(new Date());
    const ollamaUrl = process.env.OLLAMA_URL?.trim();
    const geminiKey = process.env.GEMINI_API_KEY?.trim();

    let llmExtracted: ExtractedFields | null = null;
    if (ollamaUrl) {
      const prompt = buildLlmPrompt(userText, expectedField, prevDraft, todayIso);
      llmExtracted = await tryExtractWithOllama(prompt, ollamaUrl);
      if (llmExtracted) mode = 'ollama';
    } else if (geminiKey) {
      const prompt = buildLlmPrompt(userText, expectedField, prevDraft, todayIso);
      llmExtracted = await tryExtractWithGemini(prompt, geminiKey);
      if (llmExtracted) mode = 'gemini';
    }

    if (llmExtracted) {
      extracted = llmExtracted;
    } else {
      extracted = extractFieldsLocally(userText, expectedField, prevDraft);
      mode = 'local';
    }
  }

  // Handle direct confirmation when already ready to save
  if (wasReadyToSave && extracted.confirmSave && !hasAnyExtractedField({ ...extracted, confirmSave: false })) {
    return {
      reply: '¡Perfecto! Guardando el videojuego en tu archivo.',
      draft: prevDraft,
      nextField: 'confirm',
      missingFields: [],
      coverCandidates: [],
      readyToSave: true,
      shouldSaveNow: true,
      mode,
    };
  }

  const nextDraft = mergeExtractedFields(prevDraft, extracted);

  // Automatic cover search when title >= 2 chars and (no coverUrl yet OR title changed)
  let coverCandidates: CoverCandidate[] = [];
  const nextTitle = nextDraft.title?.trim() ?? '';
  const prevTitle = prevDraft.title?.trim() ?? '';
  const titleChanged = nextTitle.length >= 2 && nextTitle.toLowerCase() !== prevTitle.toLowerCase();
  const needsCover = nextTitle.length >= 2 && (!nextDraft.coverUrl || titleChanged);

  if (needsCover) {
    try {
      coverCandidates = await searchGameCovers(nextTitle);
      if (coverCandidates.length > 0) {
        nextDraft.coverUrl = coverCandidates[0].coverUrl;
      } else if (titleChanged) {
        delete nextDraft.coverUrl;
      }
    } catch {
      coverCandidates = [];
    }
  }

  const missingFields = getMissingFields(nextDraft);
  const nextField: AssistantField | 'confirm' = missingFields[0] ?? 'confirm';
  const readyToSave = missingFields.length === 0;
  const reply = buildNextReply(nextField, nextDraft, extracted, hasUserTurn, wasReadyToSave);

  return {
    reply,
    draft: nextDraft,
    nextField,
    missingFields,
    coverCandidates,
    readyToSave,
    shouldSaveNow: false,
    mode,
  };
}
