import { useEffect, useState } from 'react';
import { CheckCircle2, Pencil, Trash2, X } from 'lucide-react';
import { useEscapeKey } from '../hooks/useEscapeKey';
import {
  formatPlatformGenre,
  formatPlayedDate,
  getAverageRating,
  type Game,
} from '../types';
import { StarRating } from './StarRating';

interface GameDetailDrawerProps {
  game: Game;
  onClose: () => void;
  onEdit: (game: Game) => void;
  onDelete: (game: Game) => Promise<void>;
  onMarkAsPlayed?: (game: Game) => void;
}

export function GameDetailDrawer({
  game,
  onClose,
  onEdit,
  onDelete,
  onMarkAsPlayed,
}: GameDetailDrawerProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const isUpcoming = game.status === 'upcoming';
  const average = getAverageRating(game.ratings);
  const showImage = Boolean(game.coverUrl) && !imgFailed;
  const platformLine = formatPlatformGenre(game.platform, game.genre);

  useEffect(() => {
    setImgFailed(false);
    setConfirmingDelete(false);
  }, [game.id]);

  useEscapeKey(onClose);

  async function handleConfirmDelete() {
    setDeleting(true);
    try {
      await onDelete(game);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div
      className="backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="detail-drawer-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <aside className="drawer">
        <div className="drawer__header">
          <h2 id="detail-drawer-title" className="drawer__title">
            Ficha del juego
          </h2>
          <button
            type="button"
            className="btn-icon"
            onClick={onClose}
            aria-label="Cerrar ficha"
          >
            <X size={20} />
          </button>
        </div>

        <div className="drawer__body">
          <div className="detail-hero">
            <div className="detail-hero__cover">
              {showImage ? (
                <img
                  src={game.coverUrl}
                  alt={`Portada de ${game.title}`}
                  className="game-card__cover"
                  onError={() => setImgFailed(true)}
                />
              ) : (
                <div className="game-card__placeholder">
                  <span className="game-card__placeholder-title">{game.title}</span>
                </div>
              )}
            </div>

            <div className="detail-hero__meta">
              <h3 className="detail-hero__game-title">{game.title}</h3>
              <p className="detail-hero__line">{platformLine}</p>
              {!isUpcoming && game.playedDate && (
                <p className="detail-hero__line tabular">
                  Jugado el {formatPlayedDate(game.playedDate)}
                </p>
              )}
              {!isUpcoming &&
                (average !== null ? (
                  <div className="detail-hero__average">
                    <StarRating value={average} size={17} />
                    <span>{average.toFixed(1)} / 5</span>
                  </div>
                ) : (
                  <p className="detail-hero__line">Calificación general: No aplica</p>
                ))}
            </div>
          </div>

          {!isUpcoming && (
            <section className="detail-section">
              <h3 className="detail-section__heading">Valoración por apartados</h3>
              <div className="rating-breakdown">
                <div className="rating-breakdown__row">
                  <span className="rating-breakdown__label">Jugabilidad</span>
                  {game.ratings.gameplay !== null ? (
                    <span className="rating-breakdown__value">
                      <StarRating value={game.ratings.gameplay} size={16} />
                      <span>{game.ratings.gameplay} / 5</span>
                    </span>
                  ) : (
                    <span className="rating-breakdown__na">No aplica</span>
                  )}
                </div>
                <div className="rating-breakdown__row">
                  <span className="rating-breakdown__label">Historia</span>
                  {game.ratings.story !== null ? (
                    <span className="rating-breakdown__value">
                      <StarRating value={game.ratings.story} size={16} />
                      <span>{game.ratings.story} / 5</span>
                    </span>
                  ) : (
                    <span className="rating-breakdown__na">No aplica</span>
                  )}
                </div>
                <div className="rating-breakdown__row">
                  <span className="rating-breakdown__label">Música</span>
                  {game.ratings.music !== null ? (
                    <span className="rating-breakdown__value">
                      <StarRating value={game.ratings.music} size={16} />
                      <span>{game.ratings.music} / 5</span>
                    </span>
                  ) : (
                    <span className="rating-breakdown__na">No aplica</span>
                  )}
                </div>
              </div>
            </section>
          )}

          <section className="detail-section">
            <h3 className="detail-section__heading">Notas personales</h3>
            {game.notes.trim() ? (
              <p className="detail-notes">{game.notes}</p>
            ) : (
              <p className="detail-notes detail-notes--empty">
                {isUpcoming
                  ? 'Sin notas añadidas.'
                  : 'No has escrito notas para este juego. Puedes añadir tus impresiones editando la ficha.'}
              </p>
            )}
          </section>
        </div>

        <div
          className={`drawer__footer ${isUpcoming && !confirmingDelete ? 'drawer__footer--upcoming' : ''}`}
        >
          {confirmingDelete ? (
            <>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => setConfirmingDelete(false)}
                disabled={deleting}
              >
                Cancelar
              </button>
              <button
                type="button"
                className="btn-danger"
                onClick={handleConfirmDelete}
                disabled={deleting}
              >
                {deleting ? 'Eliminando...' : 'Confirmar borrado'}
              </button>
            </>
          ) : isUpcoming ? (
            <>
              <button
                type="button"
                className="btn-danger"
                onClick={() => setConfirmingDelete(true)}
              >
                <Trash2 size={16} aria-hidden="true" />
                <span>Eliminar</span>
              </button>
              <div className="drawer__footer-actions">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => onEdit(game)}
                >
                  <Pencil size={16} aria-hidden="true" />
                  <span>Editar</span>
                </button>
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => onMarkAsPlayed?.(game)}
                >
                  <CheckCircle2 size={16} aria-hidden="true" />
                  <span>Marcar como jugado</span>
                </button>
              </div>
            </>
          ) : (
            <>
              <button
                type="button"
                className="btn-danger"
                onClick={() => setConfirmingDelete(true)}
              >
                <Trash2 size={16} aria-hidden="true" />
                <span>Eliminar</span>
              </button>
              <button
                type="button"
                className="btn-primary"
                onClick={() => onEdit(game)}
              >
                <Pencil size={16} aria-hidden="true" />
                <span>Editar juego</span>
              </button>
            </>
          )}
        </div>
      </aside>
    </div>
  );
}
