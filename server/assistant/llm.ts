import type { AssistantDraft, AssistantField } from '../../shared/types.js';
import { DEFAULT_GENRES, DEFAULT_PLATFORMS } from '../../shared/constants.js';
import { fetchWithTimeout } from '../http.js';
import {
  clampRating,
  cleanTitleString,
  isValidIsoDate,
  normalizeGenreName,
  normalizePlatformName,
  type ExtractedFields,
} from './extractors.js';

const LLM_TIMEOUT_MS = 6000;

export function buildLlmPrompt(
  userMessage: string,
  expectedField: AssistantField | 'confirm',
  currentDraft: AssistantDraft,
  todayIso: string,
): string {
  const knownPlatforms = DEFAULT_PLATFORMS.filter((p) => p !== 'Otra').join(', ');
  const knownGenres = DEFAULT_GENRES.filter((g) => g !== 'Otro').join(', ');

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
    `- Normaliza plataformas habituales a: ${knownPlatforms}; si indica otra consola, conserva su nombre limpio.`,
    `- Normaliza géneros habituales a: ${knownGenres}; si indica otro género, conserva su texto limpio.`,
    '- Si expectedField es "genre" y el usuario dice no/omitir/saltar/ninguno/paso/sin tipo/sin genero, pon skipGenre: true.',
    '- Normaliza fechas relativas ("hoy", "ayer", "anteayer") usando la fecha actual en formato YYYY-MM-DD.',
    '- Valoraciones deben ser enteros de 1 a 5.',
    '- Si expectedField es "notes" y el usuario dice no/nada/omitir/saltar, pon skipNotes: true.',
    '- Si expectedField es "confirm" y el usuario confirma (sí, guardar, añadir, vale, ok) sin pedir cambios, pon confirmSave: true.',
  ].join('\n');
}

export function parseLlmJson(rawText: string): ExtractedFields | null {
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
  try {
    const res = await fetchWithTimeout(url, init, timeoutMs);
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export async function tryExtractWithOllama(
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

export async function tryExtractWithGemini(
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
