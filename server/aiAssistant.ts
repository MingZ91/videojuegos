import { searchGameCovers } from './coverSearch.js';
import type {
  AssistantDraft,
  AssistantField,
  AssistantMessage,
  AssistantRole,
  AssistantTurnRequest,
  AssistantTurnResponse,
  CoverCandidate,
} from '../shared/types.js';
import {
  buildNextReply,
  getMissingFields,
  mergeExtractedFields,
  sanitizeDraft,
} from './assistant/conversation.js';
import {
  extractFieldsLocally,
  formatIsoDate,
  hasAnyExtractedField,
  type ExtractedFields,
} from './assistant/extractors.js';
import {
  buildLlmPrompt,
  tryExtractWithGemini,
  tryExtractWithOllama,
} from './assistant/llm.js';

export type {
  AssistantRole,
  AssistantMessage,
  AssistantField,
  AssistantDraft,
  AssistantTurnRequest,
  AssistantTurnResponse,
};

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

  if (
    raw.draft !== undefined &&
    (typeof raw.draft !== 'object' || raw.draft === null || Array.isArray(raw.draft))
  ) {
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
  if (
    wasReadyToSave &&
    extracted.confirmSave &&
    !hasAnyExtractedField({ ...extracted, confirmSave: false })
  ) {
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
  const titleChanged =
    nextTitle.length >= 2 && nextTitle.toLowerCase() !== prevTitle.toLowerCase();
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
