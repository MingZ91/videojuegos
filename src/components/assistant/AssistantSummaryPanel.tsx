import { useEffect, useState } from 'react';
import { Check, Loader2, Star } from 'lucide-react';
import {
  formatPlatformGenre,
  formatPlayedDate,
  type AssistantDraft,
  type CoverCandidate,
} from '../../types';
import { CoverCandidatePicker } from '../CoverCandidatePicker';

interface AssistantSummaryPanelProps {
  draft: AssistantDraft;
  coverCandidates: CoverCandidate[];
  readyToSave: boolean;
  isBusy: boolean;
  saving: boolean;
  onSelectCover: (coverUrl: string) => void;
  onConfirmSave: () => void;
}

export function AssistantSummaryPanel({
  draft,
  coverCandidates,
  readyToSave,
  isBusy,
  saving,
  onSelectCover,
  onConfirmSave,
}: AssistantSummaryPanelProps) {
  const [coverError, setCoverError] = useState(false);

  useEffect(() => {
    setCoverError(false);
  }, [draft.coverUrl]);

  const showCoverImage = Boolean(draft.coverUrl) && !coverError;
  const platformGenreLine = formatPlatformGenre(draft.platform, draft.genre);

  const ratingRows: Array<{ label: string; value?: number }> = [
    { label: 'Jugabilidad', value: draft.ratings?.gameplay },
    { label: 'Historia', value: draft.ratings?.story },
    { label: 'Música', value: draft.ratings?.music },
  ];

  return (
    <aside className="assistant-summary" aria-label="Resumen del videojuego">
      <div className="assistant-summary__content">
        <div className="assistant-summary__hero">
          <div className="assistant-summary__cover">
            {showCoverImage ? (
              <img
                src={draft.coverUrl}
                alt={`Portada de ${draft.title}`}
                onError={() => setCoverError(true)}
              />
            ) : (
              <div className="game-card__placeholder">
                <span className="assistant-summary__placeholder-title">{draft.title}</span>
              </div>
            )}
          </div>

          <div className="assistant-summary__meta">
            <h3 className="assistant-summary__title">{draft.title}</h3>
            {platformGenreLine && (
              <p className="assistant-summary__line">{platformGenreLine}</p>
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
            <CoverCandidatePicker
              className="assistant-cover-candidates"
              candidates={coverCandidates}
              selectedUrl={draft.coverUrl ?? ''}
              disabled={isBusy}
              ariaLabel="Portadas candidatas"
              onSelect={onSelectCover}
            />
          </div>
        )}
      </div>

      {readyToSave && (
        <div className="assistant-summary__footer">
          <button
            type="button"
            className="btn-primary assistant-summary__confirm"
            disabled={isBusy}
            onClick={onConfirmSave}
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
  );
}
