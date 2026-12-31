import type { Game, GameStatus } from '../types';
import { GameCard } from './GameCard';

interface GameGridProps {
  games: Game[];
  hasAnyGames: boolean;
  section?: GameStatus;
  onSelectGame: (game: Game) => void;
  onAddGame: () => void;
  onResetFilters: () => void;
}

export function GameGrid({
  games,
  hasAnyGames,
  section = 'played',
  onSelectGame,
  onAddGame,
  onResetFilters,
}: GameGridProps) {
  if (!hasAnyGames) {
    if (section === 'upcoming') {
      return (
        <div className="empty-state">
          <h2 className="empty-state__title">Sin próximos juegos</h2>
          <p className="empty-state__text">
            Todavía no tienes próximos juegos en tu lista.
          </p>
          <button type="button" className="btn-primary" onClick={onAddGame}>
            Añadir próximo juego
          </button>
        </div>
      );
    }

    return (
      <div className="empty-state">
        <h2 className="empty-state__title">Tu colección está vacía</h2>
        <p className="empty-state__text">
          Registra los videojuegos que has completado, valora su jugabilidad, historia y música, y guarda tus impresiones personales.
        </p>
        <button type="button" className="btn-primary" onClick={onAddGame}>
          Añadir primer juego
        </button>
      </div>
    );
  }

  if (games.length === 0) {
    return (
      <div className="empty-state">
        <h2 className="empty-state__title">No hay coincidencias</h2>
        <p className="empty-state__text">
          Prueba con otro nombre o cambia la plataforma seleccionada para ver el resto de tu colección.
        </p>
        <button type="button" className="btn-secondary" onClick={onResetFilters}>
          Limpiar filtros
        </button>
      </div>
    );
  }

  return (
    <div className="game-grid">
      {games.map((game) => (
        <GameCard key={game.id} game={game} onSelect={onSelectGame} />
      ))}
    </div>
  );
}
