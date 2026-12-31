import { Search, X } from 'lucide-react';
import type { GameStatus, RatingFilterOption, SortOption } from '../types';

interface FilterBarProps {
  section: GameStatus;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  selectedPlatform: string;
  platforms: string[];
  onPlatformChange: (value: string) => void;
  selectedGenre: string;
  genres: string[];
  onGenreChange: (value: string) => void;
  selectedRating: RatingFilterOption;
  onRatingChange: (value: RatingFilterOption) => void;
  sortBy: SortOption;
  onSortChange: (value: SortOption) => void;
}

const SORT_OPTIONS: Array<{ value: SortOption; label: string }> = [
  { value: 'date-desc', label: 'Más recientes' },
  { value: 'date-asc', label: 'Más antiguos' },
  { value: 'alpha-asc', label: 'A a Z' },
  { value: 'alpha-desc', label: 'Z a A' },
];

const RATING_OPTIONS: Array<{ value: RatingFilterOption; label: string }> = [
  { value: '', label: 'Todas las notas' },
  { value: '4.5', label: '4.5+ ★' },
  { value: '4', label: '4+ ★' },
  { value: '3', label: '3+ ★' },
  { value: 'under-3', label: 'Menos de 3 ★' },
];

export function FilterBar({
  section,
  searchQuery,
  onSearchChange,
  selectedPlatform,
  platforms,
  onPlatformChange,
  selectedGenre,
  genres,
  onGenreChange,
  selectedRating,
  onRatingChange,
  sortBy,
  onSortChange,
}: FilterBarProps) {
  return (
    <section className="filter-bar" aria-label="Filtros y ordenación">
      <div className="search-field">
        <Search size={16} className="search-field__icon" aria-hidden="true" />
        <input
          type="search"
          className="search-field__input"
          placeholder="Buscar juego por nombre..."
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          aria-label="Filtrar por nombre"
        />
        {searchQuery && (
          <button
            type="button"
            className="search-field__clear"
            onClick={() => onSearchChange('')}
            aria-label="Limpiar búsqueda"
          >
            <X size={15} />
          </button>
        )}
      </div>

      <select
        className="select-field"
        value={selectedPlatform}
        onChange={(e) => onPlatformChange(e.target.value)}
        aria-label="Filtrar por plataforma"
      >
        <option value="">Todas las plataformas</option>
        {platforms.map((platform) => (
          <option key={platform} value={platform}>
            {platform}
          </option>
        ))}
      </select>

      <select
        className="select-field"
        value={selectedGenre}
        onChange={(e) => onGenreChange(e.target.value)}
        aria-label="Filtrar por tipo de juego"
      >
        <option value="">Todos los tipos</option>
        {genres.map((genre) => (
          <option key={genre} value={genre}>
            {genre}
          </option>
        ))}
      </select>

      {section === 'played' && (
        <select
          className="select-field tabular"
          value={selectedRating}
          onChange={(e) => onRatingChange(e.target.value as RatingFilterOption)}
          aria-label="Filtrar por nota"
        >
          {RATING_OPTIONS.map((opt) => (
            <option key={opt.value || 'all'} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      )}

      <div className="segmented" role="radiogroup" aria-label="Ordenar juegos">
        {SORT_OPTIONS.map((opt) => {
          const active = sortBy === opt.value;
          return (
            <label
              key={opt.value}
              className={`segmented__option ${active ? 'segmented__option--active' : ''}`}
            >
              <input
                type="radio"
                name="sort-games"
                value={opt.value}
                checked={active}
                onChange={() => onSortChange(opt.value)}
              />
              <span>{opt.label}</span>
            </label>
          );
        })}
      </div>
    </section>
  );
}
