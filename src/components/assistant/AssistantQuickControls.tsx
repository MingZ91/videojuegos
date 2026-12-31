import { Star } from 'lucide-react';
import {
  DEFAULT_GENRES,
  DEFAULT_PLATFORMS,
  type AssistantField,
} from '../../types';

const QUICK_PLATFORMS = DEFAULT_PLATFORMS.filter((platform) => platform !== 'Otra');
const QUICK_GENRES = DEFAULT_GENRES.filter((genre) => genre !== 'Otro');

interface AssistantQuickControlsProps {
  nextField: AssistantField | 'confirm';
  disabled: boolean;
  onSelect: (value: string) => void;
}

export function AssistantQuickControls({
  nextField,
  disabled,
  onSelect,
}: AssistantQuickControlsProps) {
  if (nextField === 'gameplay' || nextField === 'story' || nextField === 'music') {
    return (
      <div className="assistant-quick" role="group" aria-label="Valoración rápida">
        {[1, 2, 3, 4, 5].map((score) => (
          <button
            key={score}
            type="button"
            className="assistant-quick__btn assistant-quick__btn--rating tabular"
            disabled={disabled}
            onClick={() => onSelect(String(score))}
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
            disabled={disabled}
            onClick={() => onSelect(option)}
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
            disabled={disabled}
            onClick={() => onSelect(platform)}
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
            disabled={disabled}
            onClick={() => onSelect(genre)}
          >
            {genre}
          </button>
        ))}
        <button
          type="button"
          className="assistant-quick__btn"
          disabled={disabled}
          onClick={() => onSelect('Omitir')}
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
          disabled={disabled}
          onClick={() => onSelect('Omitir')}
        >
          Omitir notas
        </button>
      </div>
    );
  }

  return null;
}
