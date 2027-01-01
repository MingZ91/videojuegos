import { Plus } from 'lucide-react';
import type { ActiveSection } from '../types';

interface HeaderProps {
  activeTab: ActiveSection;
  totalGames: number;
  visibleGames: number;
  rankedGames?: number;
  onAddGame: () => void;
}

export function Header({
  activeTab,
  totalGames,
  visibleGames,
  rankedGames = 0,
  onAddGame,
}: HeaderProps) {
  let countText: string;

  if (activeTab === 'tierlist') {
    countText =
      totalGames === 0
        ? 'Sin juegos jugados'
        : `${rankedGames} de ${totalGames} clasificados`;
  } else {
    const emptyText =
      activeTab === 'upcoming' ? 'Sin próximos juegos' : 'Sin juegos registrados';

    countText =
      totalGames === 0
        ? emptyText
        : visibleGames === totalGames
          ? `${totalGames} ${totalGames === 1 ? 'juego' : 'juegos'}`
          : `${visibleGames} de ${totalGames} juegos`;
  }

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
