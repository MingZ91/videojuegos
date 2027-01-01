import { useState } from 'react';
import { Star } from 'lucide-react';

interface StarRatingProps {
  value: number | null;
  onChange?: (next: number) => void;
  size?: number;
  label?: string;
}

export function StarRating({ value, onChange, size = 16, label }: StarRatingProps) {
  const [hovered, setHovered] = useState<number | null>(null);
  const interactive = typeof onChange === 'function';
  const displayValue = hovered ?? value;
  const fallbackLabel =
    value === null ? 'Valoración: No aplica' : `Valoración: ${value.toFixed(1)} de 5 estrellas`;

  return (
    <div
      className="star-rating"
      role={interactive ? 'radiogroup' : 'img'}
      aria-label={label ?? fallbackLabel}
      onMouseLeave={interactive ? () => setHovered(null) : undefined}
    >
      {[1, 2, 3, 4, 5].map((star) => {
        const filled = displayValue !== null && star <= Math.round(displayValue);
        if (!interactive) {
          return (
            <Star
              key={star}
              size={size}
              className={filled ? 'star-rating__star--filled' : 'star-rating__star--empty'}
              fill={filled ? 'currentColor' : 'none'}
              strokeWidth={1.75}
              aria-hidden="true"
            />
          );
        }

        return (
          <button
            key={star}
            type="button"
            role="radio"
            aria-checked={value === star}
            aria-label={`${star} de 5 estrellas`}
            className="star-rating__btn"
            onMouseEnter={() => setHovered(star)}
            onClick={() => onChange(star)}
          >
            <Star
              size={size}
              className={filled ? 'star-rating__star--filled' : 'star-rating__star--empty'}
              fill={filled ? 'currentColor' : 'none'}
              strokeWidth={1.75}
            />
          </button>
        );
      })}
    </div>
  );
}
