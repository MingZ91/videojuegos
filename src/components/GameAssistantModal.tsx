import { useEffect, useRef, useState } from 'react';
import { Check, Loader2, Send, Star, X } from 'lucide-react';
import { sendAssistantTurnApi } from '../api/gamesApi';
import {
  DEFAULT_GENRES,
  DEFAULT_PLATFORMS,
  formatPlayedDate,
  type AssistantDraft,
  type AssistantField,
  type AssistantMessage,
  type CoverCandidate,
  type GameInput,
} from '../types';

interface GameAssistantModalProps {
  onClose: () => void;
  onSave: (input: GameInput) => Promise<void>;
  onSwitchToManual: (draft: AssistantDraft) => void;
}

const INITIAL_ASSISTANT_MESSAGE: AssistantMessage = {
  role: 'assistant',
  content: '¿Qué videojuego has jugado?',
};

const QUICK_PLATFORMS = DEFAULT_PLATFORMS.filter((platform) => platform !== 'Otra');
const QUICK_GENRES = DEFAULT_GENRES.filter((genre) => genre !== 'Otro');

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

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose, saving]);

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

  function renderQuickControls() {
    if (nextField === 'gameplay' || nextField === 'story' || nextField === 'music') {
      return (
        <div className="assistant-quick" role="group" aria-label="Valoración rápida">
          {[1, 2, 3, 4, 5].map((score) => (
            <button
              key={score}
              type="button"
              className="assistant-quick__btn assistant-quick__btn--rating tabular"
              disabled={isBusy}
              onClick={() => void submitMessage(String(score))}
            >
              <span>{score}</span>
              <Star
                size={14}
                className="star-rating__star--filled"
                fill="currentColor"
                strokeWidth={1.75}
                aria-hidden="true"
              />
            </button>
          ))}
        </div>
      );
    }

    if (nextField === 'playedDate') {
      return (
        <div className="assistant-quick" role="group" aria-label="Fecha rápida">
          {['Hoy', 'Ayer'].map((option) => (
            <button
              key={option}
              type="button"
              className="assistant-quick__btn"
              disabled={isBusy}
              onClick={() => void submitMessage(option)}
            >
              {option}
            </button>
          ))}
        </div>
      );
    }

    if (nextField === 'platform') {
      return (
        <div className="assistant-quick" role="group" aria-label="Plataformas habituales">
          {QUICK_PLATFORMS.map((platform) => (
            <button
              key={platform}
              type="button"
              className="assistant-quick__btn"
              disabled={isBusy}
              onClick={() => void submitMessage(platform)}
            >
              {platform}
            </button>
          ))}
        </div>
      );
    }

    if (nextField === 'genre') {
      return (
        <div className="assistant-quick" role="group" aria-label="Tipos de juego habituales">
          {QUICK_GENRES.map((genre) => (
            <button
              key={genre}
              type="button"
              className="assistant-quick__btn"
              disabled={isBusy}
              onClick={() => void submitMessage(genre)}
            >
              {genre}
            </button>
          ))}
          <button
            type="button"
            className="assistant-quick__btn"
            disabled={isBusy}
            onClick={() => void submitMessage('Omitir')}
          >
            Omitir
          </button>
        </div>
      );
    }

    if (nextField === 'notes') {
      return (
        <div className="assistant-quick" role="group" aria-label="Opciones de notas">
          <button
            type="button"
            className="assistant-quick__btn"
            disabled={isBusy}
            onClick={() => void submitMessage('Omitir')}
          >
            Omitir notas
          </button>
        </div>
      );
    }

    return null;
  }

  const ratingRows: Array<{ label: string; value?: number }> = [
    { label: 'Jugabilidad', value: draft.ratings?.gameplay },
    { label: 'Historia', value: draft.ratings?.story },
    { label: 'Música', value: draft.ratings?.music },
  ];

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
              {renderQuickControls()}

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
            <aside className="assistant-summary" aria-label="Resumen del videojuego">
              <div className="assistant-summary__content">
                <div className="assistant-summary__hero">
                  <div className="assistant-summary__cover">
                    {draft.coverUrl ? (
                      <img src={draft.coverUrl} alt={`Portada de ${draft.title}`} />
                    ) : (
                      <div className="game-card__placeholder">
                        <span className="assistant-summary__placeholder-title">{draft.title}</span>
                      </div>
                    )}
                  </div>

                  <div className="assistant-summary__meta">
                    <h3 className="assistant-summary__title">{draft.title}</h3>
                    {(draft.platform || draft.genre) && (
                      <p className="assistant-summary__line">
                        {[draft.platform, draft.genre].filter(Boolean).join(' · ')}
                      </p>
                    )}
                    {draft.playedDate && (
                      <p className="assistant-summary__line tabular">
                        {formatPlayedDate(draft.playedDate)}
                      </p>
                    )}
                  </div>
                </div>

                <div className="assistant-summary__section">
                  <span className="field__label">Valoraciones</span>
                  <div className="assistant-ratings">
                    {ratingRows.map((row) => (
                      <div key={row.label} className="assistant-ratings__row">
                        <span className="assistant-ratings__label">{row.label}</span>
                        {row.value ? (
                          <span className="assistant-ratings__value tabular">
                            <span>{row.value}/5</span>
                            <Star
                              size={13}
                              className="star-rating__star--filled"
                              fill="currentColor"
                              strokeWidth={1.75}
                              aria-hidden="true"
                            />
                          </span>
                        ) : (
                          <span className="assistant-ratings__pending">Pendiente</span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                {draft.notes && (
                  <div className="assistant-summary__section">
                    <span className="field__label">Notas</span>
                    <p className="assistant-summary__notes">{draft.notes}</p>
                  </div>
                )}

                {coverCandidates.length > 1 && (
                  <div className="assistant-summary__section">
                    <span className="field__label">Elegir otra portada</span>
                    <div
                      className="assistant-cover-candidates"
                      role="listbox"
                      aria-label="Portadas candidatas"
                    >
                      {coverCandidates.map((candidate) => {
                        const selected = draft.coverUrl === candidate.coverUrl;
                        return (
                          <button
                            key={candidate.coverUrl}
                            type="button"
                            role="option"
                            aria-selected={selected}
                            title={`${candidate.title} (${candidate.source})`}
                            className={`cover-option ${selected ? 'cover-option--selected' : ''}`}
                            disabled={isBusy}
                            onClick={() =>
                              setDraft((prev) => ({ ...prev, coverUrl: candidate.coverUrl }))
                            }
                          >
                            <img src={candidate.coverUrl} alt={candidate.title} loading="lazy" />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {readyToSave && (
                <div className="assistant-summary__footer">
                  <button
                    type="button"
                    className="btn-primary assistant-summary__confirm"
                    disabled={saving || sending}
                    onClick={() => void saveDraft(draft)}
                  >
                    {saving ? (
                      <>
                        <Loader2 size={16} className="assistant-spinner" aria-hidden="true" />
                        <span>Guardando...</span>
                      </>
                    ) : (
                      <>
                        <Check size={16} aria-hidden="true" />
                        <span>Confirmar y añadir juego</span>
                      </>
                    )}
                  </button>
                </div>
              )}
            </aside>
          )}
        </div>
      </div>
    </div>
  );
}
