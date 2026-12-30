import { Search, X } from 'lucide-react';
import type { SortOption } from '../types';

interface FilterBarProps {
  searchQuery: string;
  onSearchChange: (value: string) => void;
  selectedPlatform: string;
  platforms: string[];
  onPlatformChange: (value: string) => void;
  sortBy: SortOption;
  onSortChange: (value: SortOption) => void;
}

const SORT_OPTIONS: Array<{ value: SortOption; label: string }> = [
  { value: 'date-desc', label: 'Más recientes' },
  { value: 'date-asc', label: 'Más antiguos' },
  { value: 'alpha-asc', label: 'A a Z' },
  { value: 'alpha-desc', label: 'Z a A' },
];

export function FilterBar({
  searchQuery,
  onSearchChange,
  selectedPlatform,
  platforms,
  onPlatformChange,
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
