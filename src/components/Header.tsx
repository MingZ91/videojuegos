import { Plus } from 'lucide-react';
import type { GameStatus } from '../types';

interface HeaderProps {
  activeTab: GameStatus;
  totalGames: number;
  visibleGames: number;
  onAddGame: () => void;
}

export function Header({
  activeTab,
  totalGames,
  visibleGames,
  onAddGame,
}: HeaderProps) {
  const emptyText =
    activeTab === 'upcoming' ? 'Sin próximos juegos' : 'Sin juegos registrados';

  const countText =
    totalGames === 0
      ? emptyText
      : visibleGames === totalGames
        ? `${totalGames} ${totalGames === 1 ? 'juego' : 'juegos'}`
        : `${visibleGames} de ${totalGames} juegos`;

  const actionLabel = activeTab === 'upcoming' ? 'Añadir próximo' : 'Añadir juego';

  return (
    <header className="site-header">
      <div className="site-header__inner">
        <div className="site-brand">
          <h1 className="site-brand__title">Videojuegos</h1>
          <span className="site-brand__count">{countText}</span>
        </div>
        <button type="button" className="btn-primary" onClick={onAddGame}>
          <Plus size={18} strokeWidth={2.2} aria-hidden="true" />
          <span>{actionLabel}</span>
        </button>
      </div>
    </header>
  );
}
