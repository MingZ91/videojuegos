import { useEffect, useRef, useState } from 'react';
import { Loader2, Send, X } from 'lucide-react';
import { sendAssistantTurnApi } from '../api/gamesApi';
import { useEscapeKey } from '../hooks/useEscapeKey';
import type {
  AssistantDraft,
  AssistantField,
  AssistantMessage,
  CoverCandidate,
  GameInput,
} from '../types';
import { AssistantQuickControls } from './assistant/AssistantQuickControls';
import { AssistantSummaryPanel } from './assistant/AssistantSummaryPanel';

interface GameAssistantModalProps {
  onClose: () => void;
  onSave: (input: GameInput) => Promise<void>;
  onSwitchToManual: (draft: AssistantDraft) => void;
}

const INITIAL_ASSISTANT_MESSAGE: AssistantMessage = {
  role: 'assistant',
  content: '¿Qué videojuego has jugado?',
};

const INPUT_PLACEHOLDERS: Record<AssistantField | 'confirm', string> = {
  title: 'Escribe el título del videojuego...',
  gameplay: 'Valora la jugabilidad del 1 al 5...',
  story: 'Valora la historia del 1 al 5...',
  music: 'Valora la música del 1 al 5...',
  playedDate: 'Ej. hoy, ayer, 15 de marzo de 2026...',
  platform: 'Escribe la plataforma o consola...',
  genre: 'Indica el tipo de juego o escribe "omitir"...',
  notes: 'Añade una nota opcional o escribe "omitir"...',
  confirm: 'Confirma para guardar o indica qué quieres cambiar...',
};

function renderMessageContent(content: string) {
  const parts = content.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, index) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return <strong key={index}>{part.slice(2, -2)}</strong>;
    }
    return <span key={index}>{part}</span>;
  });
}

function buildGameInput(draft: AssistantDraft): GameInput | null {
  const title = draft.title?.trim() ?? '';
  const platform = draft.platform?.trim() ?? '';
  const playedDate = draft.playedDate?.trim() ?? '';
  const gameplay = draft.ratings?.gameplay;
  const story = draft.ratings?.story;
  const music = draft.ratings?.music;

  if (!title || !platform || !playedDate || !gameplay || !story || !music) {
    return null;
  }

  return {
    title,
    platform,
    genre: draft.genre?.trim() ?? '',
    playedDate,
    ratings: { gameplay, story, music },
    notes: draft.notes?.trim() ?? '',
    coverUrl: draft.coverUrl?.trim() ?? '',
  };
}

export function GameAssistantModal({
  onClose,
  onSave,
  onSwitchToManual,
}: GameAssistantModalProps) {
  const [messages, setMessages] = useState<AssistantMessage[]>([INITIAL_ASSISTANT_MESSAGE]);
  const [draft, setDraft] = useState<AssistantDraft>({});
  const [nextField, setNextField] = useState<AssistantField | 'confirm'>('title');
  const [coverCandidates, setCoverCandidates] = useState<CoverCandidate[]>([]);
  const [readyToSave, setReadyToSave] = useState(false);

  const [inputValue, setInputValue] = useState('');
  const [sending, setSending] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const isBusy = sending || saving;
  const hasDraftPreview = Boolean(draft.title?.trim());

  useEscapeKey(onClose, !saving);

  useEffect(() => {
    return () => abortRef.current?.abort();
  }, []);

  useEffect(() => {
    const behavior: ScrollBehavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      ? 'auto'
      : 'smooth';
    messagesEndRef.current?.scrollIntoView({ behavior, block: 'end' });
  }, [messages, sending]);

  useEffect(() => {
    if (!isBusy) {
      inputRef.current?.focus();
    }
  }, [isBusy]);

  async function saveDraft(targetDraft: AssistantDraft) {
    const gameInput = buildGameInput(targetDraft);
    if (!gameInput) {
      setError('Faltan datos obligatorios antes de guardar el videojuego.');
      return;
    }

    setError('');
    setSaving(true);
    try {
      await onSave(gameInput);
      onClose();
    } catch (err) {
      setError((err as Error).message || 'No se pudo guardar el videojuego.');
    } finally {
      setSaving(false);
    }
  }

  async function submitMessage(rawText: string) {
    const text = rawText.trim();
    if (!text || isBusy) return;

    const previousTitle = draft.title?.trim().toLowerCase() ?? '';
    const nextMessages: AssistantMessage[] = [...messages, { role: 'user', content: text }];
    setMessages(nextMessages);
    setInputValue('');
    setError('');
    setSending(true);

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const response = await sendAssistantTurnApi(
        { messages: nextMessages, draft },
        controller.signal,
      );

      setMessages((prev) => [...prev, { role: 'assistant', content: response.reply }]);
      setDraft(response.draft);
      setNextField(response.nextField);
      setReadyToSave(response.readyToSave);
      const nextTitle = response.draft.title?.trim().toLowerCase() ?? '';
      const titleChanged = nextTitle !== previousTitle;
      if (
        response.coverCandidates.length > 0 ||
        !response.draft.title ||
        titleChanged ||
        !response.draft.coverUrl
      ) {
        setCoverCandidates(response.coverCandidates);
      }

      if (response.shouldSaveNow && response.readyToSave) {
        setSending(false);
        await saveDraft(response.draft);
        return;
      }
    } catch (err) {
      if ((err as Error).name === 'AbortError') return;
      setError((err as Error).message || 'No se pudo contactar con el asistente.');
    } finally {
      if (abortRef.current === controller) {
        setSending(false);
      }
    }
  }

  function handleFormSubmit(e: React.FormEvent) {
    e.preventDefault();
    void submitMessage(inputValue);
  }

  return (
    <div
      className="backdrop backdrop--center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="game-assistant-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
    >
      <div className={`modal modal--assistant ${hasDraftPreview ? 'modal--assistant-split' : ''}`}>
        <div className="drawer__header">
          <h2 id="game-assistant-title" className="drawer__title">
            Añadir videojuego
          </h2>
          <div className="assistant-header__actions">
            <button
              type="button"
              className="assistant-header__manual"
              onClick={() => onSwitchToManual(draft)}
              disabled={saving}
            >
              Formulario manual
            </button>
            <button
              type="button"
              className="btn-icon"
              onClick={onClose}
              disabled={saving}
              aria-label="Cerrar asistente"
            >
              <X size={20} />
            </button>
          </div>
        </div>

        <div className="assistant-body">
          <section className="assistant-chat" aria-label="Conversación del asistente">
            <div className="assistant-thread" role="log" aria-live="polite">
              {messages.map((msg, idx) => (
                <div
                  key={`${msg.role}-${idx}`}
                  className={`assistant-msg assistant-msg--${msg.role}`}
                >
                  <p className="assistant-msg__text">
                    {msg.role === 'assistant' ? renderMessageContent(msg.content) : msg.content}
                  </p>
                </div>
              ))}

              {sending && (
                <div className="assistant-msg assistant-msg--assistant assistant-msg--pending">
                  <Loader2 size={15} className="assistant-spinner" aria-hidden="true" />
                  <span className="assistant-msg__text">Pensando...</span>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>

            {error && (
              <div className="assistant-error-wrap">
                <div className="status-banner assistant-error" role="alert">
                  {error}
                </div>
              </div>
            )}

            <div className="assistant-composer">
              <AssistantQuickControls
                nextField={nextField}
                disabled={isBusy}
                onSelect={(value) => void submitMessage(value)}
              />

              <form className="assistant-input-bar" onSubmit={handleFormSubmit}>
                <input
                  ref={inputRef}
                  type="text"
                  className="field__input assistant-input-bar__input"
                  placeholder={INPUT_PLACEHOLDERS[nextField]}
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  disabled={isBusy}
                  aria-label="Escribe tu respuesta"
                />
                <button
                  type="submit"
                  className={`${
                    readyToSave && !inputValue.trim() ? 'btn-secondary' : 'btn-primary'
                  } assistant-input-bar__send`}
                  disabled={isBusy || !inputValue.trim()}
                  aria-label="Enviar mensaje"
                >
                  {sending ? (
                    <Loader2 size={17} className="assistant-spinner" aria-hidden="true" />
                  ) : (
                    <Send size={17} aria-hidden="true" />
                  )}
                </button>
              </form>
            </div>
          </section>

          {hasDraftPreview && (
            <AssistantSummaryPanel
              draft={draft}
              coverCandidates={coverCandidates}
              readyToSave={readyToSave}
              isBusy={isBusy}
              saving={saving}
              onSelectCover={(coverUrl) => setDraft((prev) => ({ ...prev, coverUrl }))}
              onConfirmSave={() => void saveDraft(draft)}
            />
          )}
        </div>
      </div>
    </div>
  );
}
