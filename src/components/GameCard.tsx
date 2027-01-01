import { useState } from 'react';
import {
  formatPlatformGenre,
  formatPlayedDate,
  getAverageRating,
  type Game,
} from '../types';
import { StarRating } from './StarRating';

interface GameCardProps {
  game: Game;
  onSelect: (game: Game) => void;
}

export function GameCard({ game, onSelect }: GameCardProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const isUpcoming = game.status === 'upcoming';
  const average = getAverageRating(game.ratings);
  const showImage = Boolean(game.coverUrl) && !imgFailed;
  const platformMeta = formatPlatformGenre(game.platform, game.genre);

  return (
    <button
      type="button"
      className="game-card"
      onClick={() => onSelect(game)}
      aria-label={`Abrir detalles de ${game.title}`}
    >
      <div className="game-card__cover-wrap">
        {showImage ? (
          <img
            src={game.coverUrl}
            alt={`Portada de ${game.title}`}
            className="game-card__cover"
            loading="lazy"
            onError={() => setImgFailed(true)}
          />
        ) : (
          <div className="game-card__placeholder">
            <span className="game-card__placeholder-title">{game.title}</span>
          </div>
        )}
      </div>

      <div className="game-card__info">
        <h2 className="game-card__title">{game.title}</h2>
        <div className="game-card__meta">
          <span className="game-card__platform">{platformMeta}</span>
          {!isUpcoming && (
            <span className="game-card__date tabular">{formatPlayedDate(game.playedDate)}</span>
          )}
        </div>
        {!isUpcoming && average !== null && (
          <div className="game-card__rating-row">
            <StarRating
              value={average}
              size={14}
              label={`Media de ${average.toFixed(1)} de 5 estrellas`}
            />
            <span className="game-card__score">{average.toFixed(1)}</span>
          </div>
        )}
      </div>
    </button>
  );
}
