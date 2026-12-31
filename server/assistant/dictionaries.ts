import type { AssistantField } from '../../shared/types.js';

export const FIELD_ORDER: AssistantField[] = [
  'title',
  'gameplay',
  'story',
  'music',
  'playedDate',
  'platform',
  'genre',
  'notes',
];

export const NUMBER_WORDS: Record<string, number> = {
  uno: 1,
  una: 1,
  un: 1,
  dos: 2,
  tres: 3,
  cuatro: 4,
  cinco: 5,
};

export const SPANISH_MONTHS: Record<string, number> = {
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

export const MONTH_REGEX_PART = Object.keys(SPANISH_MONTHS).join('|');

export const PLATFORM_PATTERNS: Array<{ pattern: RegExp; canonical: string }> = [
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

export const OTHER_CONSOLE_PATTERNS: Array<{ pattern: RegExp; label: string }> = [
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

export const GENRE_PATTERNS: Array<{ pattern: RegExp; canonical: string }> = [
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
