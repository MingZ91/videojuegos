import { useCallback, useRef, useState } from 'react';
import { Loader2, Search, Star, X } from 'lucide-react';
import { useCoverSearch } from '../hooks/useCoverSearch';
import { useEscapeKey } from '../hooks/useEscapeKey';
import {
  DEFAULT_GENRES,
  DEFAULT_PLATFORMS,
  getAverageRating,
  getTodayIso,
  type Game,
  type GameInput,
  type GameStatus,
} from '../types';
import { CoverCandidatePicker } from './CoverCandidatePicker';
import { StarRating } from './StarRating';

interface GameFormModalProps {
  initialGame?: Game | null;
  targetStatus?: GameStatus;
  onClose: () => void;
  onSave: (input: GameInput, id?: string) => Promise<void>;
}

export function GameFormModal({
  initialGame,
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

  const seedPlatform = initialGame?.platform;
  const seedIsPreset = seedPlatform
    ? (DEFAULT_PLATFORMS as readonly string[]).includes(seedPlatform)
    : true;

  const seedGenre = (initialGame?.genre ?? '').trim();
  const seedGenreIsPreset = seedGenre
    ? (DEFAULT_GENRES as readonly string[]).includes(seedGenre) && seedGenre !== 'Otro'
    : true;

  const allInitialRatingsNull = Boolean(
    initialGame &&
      initialGame.ratings.gameplay === null &&
      initialGame.ratings.story === null &&
      initialGame.ratings.music === null,
  );

  function resolveInitialRating(val: number | null | undefined): number | null {
    if (!initialGame) return 4;
    if (isConvertingToPlayed && allInitialRatingsNull) return 4;
    return val ?? null;
  }

  const [title, setTitle] = useState(initialGame?.title ?? '');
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
    initialGame?.playedDate || getTodayIso(),
  );
  const [gameplay, setGameplay] = useState<number | null>(() =>
    resolveInitialRating(initialGame?.ratings.gameplay),
  );
  const [story, setStory] = useState<number | null>(() =>
    resolveInitialRating(initialGame?.ratings.story),
  );
  const [music, setMusic] = useState<number | null>(() =>
    resolveInitialRating(initialGame?.ratings.music),
  );
  const [notes, setNotes] = useState(initialGame?.notes ?? '');
  const [coverUrl, setCoverUrl] = useState(initialGame?.coverUrl ?? '');

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string>('');

  const manualGenreTouchedRef = useRef<boolean>(Boolean(seedGenre));

  const applyAutoGenre = useCallback((detected: string) => {
    if (manualGenreTouchedRef.current) return;
    const clean = detected.trim();
    if (!clean) return;
    if ((DEFAULT_GENRES as readonly string[]).includes(clean) && clean !== 'Otro') {
      setGenreChoice(clean);
      setCustomGenre('');
    } else {
      setGenreChoice('Otro');
      setCustomGenre(clean);
    }
  }, []);

  const {
    candidates,
    searchingCovers,
    coverStatus,
    runCoverSearch,
    markCoverTouched,
  } = useCoverSearch({
    title,
    autoSearch: !isEditing,
    initialManualCoverTouched: Boolean(initialGame?.coverUrl),
    onAutoSelectCover: setCoverUrl,
    onAutoGenre: applyAutoGenre,
  });

  useEscapeKey(onClose);

  const liveAverage = getAverageRating({ gameplay, story, music });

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
              ratings: { gameplay: null, story: null, music: null },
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
                Al escribir el título se busca automáticamente la portada y el tipo de juego en Steam, Nintendo y Wikipedia.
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
                    onChange={(e) => {
                      manualGenreTouchedRef.current = true;
                      setGenreChoice(e.target.value);
                    }}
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
                  onChange={(e) => {
                    manualGenreTouchedRef.current = true;
                    setGenreChoice(e.target.value);
                  }}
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
                  onChange={(e) => {
                    manualGenreTouchedRef.current = true;
                    setCustomGenre(e.target.value);
                  }}
                />
              </div>
            )}

            <div className="cover-section">
              <div className="cover-section__header">
                <span className="field__label">Portada</span>
                {coverStatus && <span className="field__hint">{coverStatus}</span>}
              </div>

              <CoverCandidatePicker
                candidates={candidates}
                selectedUrl={coverUrl}
                ariaLabel="Portadas encontradas"
                onSelect={(candidate) => {
                  markCoverTouched();
                  setCoverUrl(candidate.coverUrl);
                  if (!manualGenreTouchedRef.current && candidate.genre) {
                    applyAutoGenre(candidate.genre);
                  }
                }}
              />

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
                      markCoverTouched();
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
                  <div className="ratings-editor__controls">
                    <StarRating
                      value={gameplay}
                      onChange={setGameplay}
                      size={20}
                      label="Valoración de jugabilidad"
                    />
                    <button
                      type="button"
                      className={`rating-na-btn ${gameplay === null ? 'rating-na-btn--active' : ''}`}
                      aria-pressed={gameplay === null}
                      onClick={() => setGameplay(gameplay === null ? 3 : null)}
                    >
                      No aplica
                    </button>
                  </div>
                </div>
                <div className="ratings-editor__row">
                  <span className="ratings-editor__label">Historia</span>
                  <div className="ratings-editor__controls">
                    <StarRating
                      value={story}
                      onChange={setStory}
                      size={20}
                      label="Valoración de historia"
                    />
                    <button
                      type="button"
                      className={`rating-na-btn ${story === null ? 'rating-na-btn--active' : ''}`}
                      aria-pressed={story === null}
                      onClick={() => setStory(story === null ? 3 : null)}
                    >
                      No aplica
                    </button>
                  </div>
                </div>
                <div className="ratings-editor__row">
                  <span className="ratings-editor__label">Música</span>
                  <div className="ratings-editor__controls">
                    <StarRating
                      value={music}
                      onChange={setMusic}
                      size={20}
                      label="Valoración de música"
                    />
                    <button
                      type="button"
                      className={`rating-na-btn ${music === null ? 'rating-na-btn--active' : ''}`}
                      aria-pressed={music === null}
                      onClick={() => setMusic(music === null ? 3 : null)}
                    >
                      No aplica
                    </button>
                  </div>
                </div>
                <div className="ratings-editor__summary">
                  <span className="ratings-editor__summary-label">
                    Calificación general (media)
                  </span>
                  <span className="ratings-editor__summary-value tabular">
                    {liveAverage !== null ? (
                      <>
                        <Star
                          size={16}
                          className="star-rating__star--filled"
                          fill="currentColor"
                          strokeWidth={1.75}
                          aria-hidden="true"
                        />
                        <span>{liveAverage.toFixed(1)} / 5</span>
                      </>
                    ) : (
                      <span className="ratings-editor__summary-na">No aplica</span>
                    )}
                  </span>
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
