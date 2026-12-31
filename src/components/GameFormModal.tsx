import { useEffect, useRef, useState } from 'react';
import { Loader2, Search, X } from 'lucide-react';
import { searchCoversApi } from '../api/gamesApi';
import {
  DEFAULT_GENRES,
  DEFAULT_PLATFORMS,
  type AssistantDraft,
  type CoverCandidate,
  type Game,
  type GameInput,
  type GameStatus,
} from '../types';
import { StarRating } from './StarRating';

interface GameFormModalProps {
  initialGame?: Game | null;
  initialDraft?: AssistantDraft | null;
  targetStatus?: GameStatus;
  onClose: () => void;
  onSave: (input: GameInput, id?: string) => Promise<void>;
}

function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function GameFormModal({
  initialGame,
  initialDraft,
  targetStatus,
  onClose,
  onSave,
}: GameFormModalProps) {
  const isEditing = Boolean(initialGame);
  const effectiveStatus: GameStatus = targetStatus ?? initialGame?.status ?? 'played';
  const isUpcomingForm = effectiveStatus === 'upcoming';
  const isConvertingToPlayed = Boolean(
    initialGame && initialGame.status === 'upcoming' && effectiveStatus === 'played',
  );

  const seedPlatform = initialGame?.platform ?? initialDraft?.platform;
  const seedIsPreset = seedPlatform
    ? (DEFAULT_PLATFORMS as readonly string[]).includes(seedPlatform)
    : true;

  const seedGenre = (initialGame?.genre ?? initialDraft?.genre ?? '').trim();
  const seedGenreIsPreset = seedGenre
    ? (DEFAULT_GENRES as readonly string[]).includes(seedGenre) && seedGenre !== 'Otro'
    : true;

  const [title, setTitle] = useState(initialGame?.title ?? initialDraft?.title ?? '');
  const [platformChoice, setPlatformChoice] = useState(
    seedPlatform ? (seedIsPreset ? seedPlatform : 'Otra') : 'PC',
  );
  const [customPlatform, setCustomPlatform] = useState(
    seedPlatform && !seedIsPreset ? seedPlatform : '',
  );
  const [genreChoice, setGenreChoice] = useState(
    seedGenre ? (seedGenreIsPreset ? seedGenre : 'Otro') : '',
  );
  const [customGenre, setCustomGenre] = useState(
    seedGenre && !seedGenreIsPreset ? seedGenre : '',
  );
  const [playedDate, setPlayedDate] = useState(
    initialGame?.playedDate || initialDraft?.playedDate || getTodayIso(),
  );
  const [gameplay, setGameplay] = useState(
    initialGame?.ratings.gameplay ?? initialDraft?.ratings?.gameplay ?? 4,
  );
  const [story, setStory] = useState(
    initialGame?.ratings.story ?? initialDraft?.ratings?.story ?? 4,
  );
  const [music, setMusic] = useState(
    initialGame?.ratings.music ?? initialDraft?.ratings?.music ?? 4,
  );
  const [notes, setNotes] = useState(initialGame?.notes ?? initialDraft?.notes ?? '');
  const [coverUrl, setCoverUrl] = useState(
    initialGame?.coverUrl ?? initialDraft?.coverUrl ?? '',
  );

  const [candidates, setCandidates] = useState<CoverCandidate[]>([]);
  const [searchingCovers, setSearchingCovers] = useState(false);
  const [coverStatus, setCoverStatus] = useState<string>('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string>('');

  const manualCoverTouchedRef = useRef<boolean>(
    Boolean(initialGame?.coverUrl || initialDraft?.coverUrl),
  );
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  async function runCoverSearch(query: string, autoPickFirst: boolean) {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setCandidates([]);
      setCoverStatus('');
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setSearchingCovers(true);
    setCoverStatus('Buscando portadas...');
    try {
      const results = await searchCoversApi(trimmed, controller.signal);
      setCandidates(results);
      if (results.length === 0) {
        setCoverStatus('No se encontraron portadas automáticas. Puedes pegar una URL abajo.');
      } else {
        setCoverStatus(`Se encontraron ${results.length} portadas. Pulsa una para elegirla.`);
        if (autoPickFirst && !manualCoverTouchedRef.current) {
          setCoverUrl(results[0].coverUrl);
        }
      }
    } catch (err) {
      if ((err as Error).name === 'AbortError') return;
      setCoverStatus('No se pudo conectar con el buscador de portadas.');
    } finally {
      if (abortRef.current === controller) {
        setSearchingCovers(false);
      }
    }
  }

  // Automatic cover lookup while typing a new game title
  useEffect(() => {
    if (isEditing) return;
    const trimmed = title.trim();
    if (trimmed.length < 3) return;

    const timer = window.setTimeout(() => {
      void runCoverSearch(trimmed, true);
    }, 550);

    return () => window.clearTimeout(timer);
  }, [title, isEditing]);

  useEffect(() => {
    return () => abortRef.current?.abort();
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const cleanTitle = title.trim();
    const resolvedPlatform =
      platformChoice === 'Otra' ? customPlatform.trim() : platformChoice;
    const resolvedGenre =
      genreChoice === 'Otro' ? customGenre.trim() : genreChoice;

    if (!cleanTitle) {
      setError('Escribe el nombre del videojuego.');
      return;
    }
    if (!resolvedPlatform) {
      setError(
        isUpcomingForm
          ? 'Indica la plataforma.'
          : 'Indica la plataforma donde lo jugaste.',
      );
      return;
    }

    setError('');
    setSaving(true);
    try {
      await onSave(
        isUpcomingForm
          ? {
              title: cleanTitle,
              platform: resolvedPlatform,
              genre: resolvedGenre,
              status: 'upcoming',
              playedDate: '',
              ratings: { gameplay: 3, story: 3, music: 3 },
              notes,
              coverUrl: coverUrl.trim(),
            }
          : {
              title: cleanTitle,
              platform: resolvedPlatform,
              genre: resolvedGenre,
              status: 'played',
              playedDate,
              ratings: { gameplay, story, music },
              notes,
              coverUrl: coverUrl.trim(),
            },
        initialGame?.id,
      );
      onClose();
    } catch (err) {
      setError((err as Error).message || 'No se pudo guardar el juego.');
    } finally {
      setSaving(false);
    }
  }

  const modalTitle = isConvertingToPlayed
    ? 'Marcar como jugado'
    : isUpcomingForm
      ? isEditing
        ? 'Editar próximo juego'
        : 'Añadir próximo juego'
      : isEditing
        ? 'Editar videojuego'
        : 'Añadir videojuego';

  const submitLabel = saving
    ? 'Guardando...'
    : isConvertingToPlayed
      ? 'Marcar como jugado'
      : isEditing
        ? 'Guardar cambios'
        : isUpcomingForm
          ? 'Añadir a próximos'
          : 'Guardar juego';

  return (
    <div
      className="backdrop backdrop--center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="game-form-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal">
        <div className="drawer__header">
          <h2 id="game-form-title" className="drawer__title">
            {modalTitle}
          </h2>
          <button
            type="button"
            className="btn-icon"
            onClick={onClose}
            aria-label="Cerrar formulario"
          >
            <X size={20} />
          </button>
        </div>

        <form className="modal__form" onSubmit={handleSubmit}>
          <div className="modal__body">
            {error && <div className="status-banner">{error}</div>}

            <div className="field">
              <label htmlFor="game-title" className="field__label">
                Nombre del juego
              </label>
              <div className="title-row">
                <input
                  id="game-title"
                  type="text"
                  className="field__input"
                  placeholder="Ej. Hollow Knight, The Witcher 3, Elden Ring..."
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  autoFocus
                  required
                />
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => void runCoverSearch(title, false)}
                  disabled={searchingCovers || title.trim().length < 2}
                >
                  {searchingCovers ? (
                    <Loader2 size={16} aria-hidden="true" />
                  ) : (
                    <Search size={16} aria-hidden="true" />
                  )}
                  <span>Buscar portada</span>
                </button>
              </div>
              <p className="field__hint">
                Al escribir el título se busca automáticamente la portada en Steam y Wikipedia.
              </p>
            </div>

            {isUpcomingForm ? (
              <div className="form-grid">
                <div className="field">
                  <label htmlFor="game-platform" className="field__label">
                    Plataforma
                  </label>
                  <select
                    id="game-platform"
                    className="field__input"
                    value={platformChoice}
                    onChange={(e) => setPlatformChoice(e.target.value)}
                  >
                    {DEFAULT_PLATFORMS.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="field">
                  <label htmlFor="game-genre" className="field__label">
                    Tipo de juego (opcional)
                  </label>
                  <select
                    id="game-genre"
                    className="field__input"
                    value={genreChoice}
                    onChange={(e) => setGenreChoice(e.target.value)}
                  >
                    <option value="">Sin especificar</option>
                    {DEFAULT_GENRES.map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            ) : (
              <div className="form-grid">
                <div className="field">
                  <label htmlFor="game-platform" className="field__label">
                    Plataforma
                  </label>
                  <select
                    id="game-platform"
                    className="field__input"
                    value={platformChoice}
                    onChange={(e) => setPlatformChoice(e.target.value)}
                  >
                    {DEFAULT_PLATFORMS.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="field">
                  <label htmlFor="game-date" className="field__label">
                    Fecha de jugado
                  </label>
                  <input
                    id="game-date"
                    type="date"
                    className="field__input tabular"
                    value={playedDate}
                    onChange={(e) => setPlayedDate(e.target.value)}
                    required
                  />
                </div>
              </div>
            )}

            {platformChoice === 'Otra' && (
              <div className="field">
                <label htmlFor="game-custom-platform" className="field__label">
                  Nombre de la plataforma
                </label>
                <input
                  id="game-custom-platform"
                  type="text"
                  className="field__input"
                  placeholder="Ej. Nintendo 3DS, GameCube, PlayStation 2..."
                  value={customPlatform}
                  onChange={(e) => setCustomPlatform(e.target.value)}
                  required
                />
              </div>
            )}

            {!isUpcomingForm && (
              <div className="field">
                <label htmlFor="game-genre" className="field__label">
                  Tipo de juego (opcional)
                </label>
                <select
                  id="game-genre"
                  className="field__input"
                  value={genreChoice}
                  onChange={(e) => setGenreChoice(e.target.value)}
                >
                  <option value="">Sin especificar</option>
                  {DEFAULT_GENRES.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {genreChoice === 'Otro' && (
              <div className="field">
                <label htmlFor="game-custom-genre" className="field__label">
                  Tipo de juego personalizado
                </label>
                <input
                  id="game-custom-genre"
                  type="text"
                  className="field__input"
                  placeholder="Ej. Soulslike, Novela visual, Lucha..."
                  value={customGenre}
                  onChange={(e) => setCustomGenre(e.target.value)}
                />
              </div>
            )}

            <div className="cover-section">
              <div className="cover-section__header">
                <span className="field__label">Portada</span>
                {coverStatus && <span className="field__hint">{coverStatus}</span>}
              </div>

              {candidates.length > 0 && (
                <div className="cover-candidates" role="listbox" aria-label="Portadas encontradas">
                  {candidates.map((item) => {
                    const selected = coverUrl === item.coverUrl;
                    return (
                      <button
                        key={item.coverUrl}
                        type="button"
                        role="option"
                        aria-selected={selected}
                        title={`${item.title} (${item.source})`}
                        className={`cover-option ${selected ? 'cover-option--selected' : ''}`}
                        onClick={() => {
                          manualCoverTouchedRef.current = true;
                          setCoverUrl(item.coverUrl);
                        }}
                      >
                        <img src={item.coverUrl} alt={item.title} loading="lazy" />
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="cover-preview-row">
                <div className="cover-preview-thumb">
                  {coverUrl ? (
                    <img src={coverUrl} alt="Vista previa de portada" />
                  ) : (
                    <div className="game-card__placeholder" />
                  )}
                </div>
                <div className="field">
                  <label htmlFor="game-cover-url" className="field__label">
                    URL de la portada (automática o manual)
                  </label>
                  <input
                    id="game-cover-url"
                    type="url"
                    className="field__input"
                    placeholder="https://..."
                    value={coverUrl}
                    onChange={(e) => {
                      manualCoverTouchedRef.current = true;
                      setCoverUrl(e.target.value);
                    }}
                  />
                </div>
              </div>
            </div>

            {!isUpcomingForm && (
              <div className="ratings-editor">
                <span className="field__label">Valoración por estrellas</span>
                <div className="ratings-editor__row">
                  <span className="ratings-editor__label">Jugabilidad</span>
                  <StarRating
                    value={gameplay}
                    onChange={setGameplay}
                    size={20}
                    label="Valoración de jugabilidad"
                  />
                </div>
                <div className="ratings-editor__row">
                  <span className="ratings-editor__label">Historia</span>
                  <StarRating
                    value={story}
                    onChange={setStory}
                    size={20}
                    label="Valoración de historia"
                  />
                </div>
                <div className="ratings-editor__row">
                  <span className="ratings-editor__label">Música</span>
                  <StarRating
                    value={music}
                    onChange={setMusic}
                    size={20}
                    label="Valoración de música"
                  />
                </div>
              </div>
            )}

            <div className="field">
              <label htmlFor="game-notes" className="field__label">
                Notas y texto libre (opcional)
              </label>
              <textarea
                id="game-notes"
                className="field__textarea"
                placeholder={
                  isUpcomingForm
                    ? 'Anota por qué te interesa, fecha estimada de lanzamiento, edición...'
                    : 'Escribe lo que te apetezca recordar: momentos favoritos, dificultad, impresiones...'
                }
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>
          </div>

          <div className="modal__footer">
            <button type="button" className="btn-secondary" onClick={onClose} disabled={saving}>
              Cancelar
            </button>
            <button type="submit" className="btn-primary" disabled={saving}>
              {submitLabel}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
