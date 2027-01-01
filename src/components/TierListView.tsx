import { useEffect, useMemo, useState, type DragEvent } from 'react';
import { X } from 'lucide-react';
import {
  GAME_TIERS,
  getAverageRating,
  type Game,
  type GameTier,
} from '../types';

interface TierListViewProps {
  games: Game[];
  onChangeTier: (id: string, tier: GameTier | null) => Promise<void> | void;
  onSelectGame: (game: Game) => void;
  onAddGame: () => void;
}

type DropTarget = GameTier | 'unranked' | null;

function compareGamesByRatingAndTitle(a: Game, b: Game): number {
  const avgA = getAverageRating(a.ratings);
  const avgB = getAverageRating(b.ratings);
  if (avgA !== null && avgB !== null && avgA !== avgB) {
    return avgB - avgA;
  }
  if (avgA !== null && avgB === null) return -1;
  if (avgA === null && avgB !== null) return 1;
  return a.title.localeCompare(b.title, 'es', { sensitivity: 'base' });
}

interface TierTileProps {
  game: Game;
  selected: boolean;
  dragging: boolean;
  onClick: () => void;
  onDragStart: (e: DragEvent<HTMLButtonElement>) => void;
  onDragEnd: () => void;
}

function TierTile({
  game,
  selected,
  dragging,
  onClick,
  onDragStart,
  onDragEnd,
}: TierTileProps) {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [game.coverUrl]);

  const showCover = Boolean(game.coverUrl) && !imgError;
  const tierDescription = game.tier ? `nivel ${game.tier}` : 'sin clasificar';

  return (
    <button
      type="button"
      draggable
      className={`tier-tile${selected ? ' tier-tile--selected' : ''}${dragging ? ' tier-tile--dragging' : ''}`}
      title={game.title}
      aria-label={`${game.title}, ${tierDescription}`}
      aria-pressed={selected}
      onClick={onClick}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
    >
      {showCover ? (
        <img
          src={game.coverUrl}
          alt={game.title}
          className="tier-tile__cover"
          loading="lazy"
          draggable={false}
          onError={() => setImgError(true)}
        />
      ) : (
        <span className="tier-tile__placeholder">
          <span className="tier-tile__placeholder-title">{game.title}</span>
        </span>
      )}
    </button>
  );
}

export function TierListView({
  games,
  onChangeTier,
  onSelectGame,
  onAddGame,
}: TierListViewProps) {
  const [selectedGameId, setSelectedGameId] = useState<string | null>(null);
  const [draggingGameId, setDraggingGameId] = useState<string | null>(null);
  const [dragOverTarget, setDragOverTarget] = useState<DropTarget>(null);

  const selectedGame = useMemo(
    () => (selectedGameId ? games.find((g) => g.id === selectedGameId) ?? null : null),
    [games, selectedGameId],
  );

  useEffect(() => {
    if (!selectedGame) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setSelectedGameId(null);
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedGame]);

  const gamesByTier = useMemo(() => {
    const grouped: Record<GameTier, Game[]> = {
      S: [],
      A: [],
      B: [],
      C: [],
      D: [],
    };
    for (const game of games) {
      if (game.tier && game.tier in grouped) {
        grouped[game.tier].push(game);
      }
    }
    for (const tier of GAME_TIERS) {
      grouped[tier].sort(compareGamesByRatingAndTitle);
    }
    return grouped;
  }, [games]);

  const unrankedGames = useMemo(
    () => games.filter((g) => g.tier === null).sort(compareGamesByRatingAndTitle),
    [games],
  );

  if (games.length === 0) {
    return (
      <div className="empty-state">
        <p className="empty-state__text">
          Aún no tienes juegos jugados para clasificar.
        </p>
        <button type="button" className="btn-primary" onClick={onAddGame}>
          Añadir juego
        </button>
      </div>
    );
  }

  function handleSelectTile(gameId: string) {
    setSelectedGameId((current) => (current === gameId ? null : gameId));
  }

  function handleAssignTier(gameId: string, tier: GameTier | null) {
    setSelectedGameId(null);
    void onChangeTier(gameId, tier);
  }

  function handleDragStart(gameId: string, e: DragEvent<HTMLButtonElement>) {
    e.dataTransfer.setData('text/plain', gameId);
    e.dataTransfer.effectAllowed = 'move';
    setDraggingGameId(gameId);
  }

  function handleDragEnd() {
    setDraggingGameId(null);
    setDragOverTarget(null);
  }

  function handleDragOver(target: Exclude<DropTarget, null>, e: DragEvent<HTMLElement>) {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverTarget !== target) {
      setDragOverTarget(target);
    }
  }

  function handleDragLeave(target: Exclude<DropTarget, null>, e: DragEvent<HTMLElement>) {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
      setDragOverTarget((current) => (current === target ? null : current));
    }
  }

  function handleDrop(targetTier: GameTier | null, e: DragEvent<HTMLElement>) {
    e.preventDefault();
    const droppedId = e.dataTransfer.getData('text/plain') || draggingGameId;
    setDraggingGameId(null);
    setDragOverTarget(null);
    if (!droppedId) return;

    const targetGame = games.find((g) => g.id === droppedId);
    if (!targetGame || targetGame.tier === targetTier) return;

    if (selectedGameId === droppedId) {
      setSelectedGameId(null);
    }
    void onChangeTier(droppedId, targetTier);
  }

  return (
    <section className="tier-list" aria-label="Tier List de videojuegos jugados">
      {selectedGame && (
        <div className="tier-action-bar" role="region" aria-label={`Clasificar ${selectedGame.title}`}>
          <div className="tier-action-bar__info">
            <span className="tier-action-bar__title">{selectedGame.title}</span>
          </div>

          <div className="tier-action-bar__controls">
            <div className="tier-action-bar__tiers" role="group" aria-label="Elegir nivel">
              {GAME_TIERS.map((tier) => {
                const isCurrent = selectedGame.tier === tier;
                return (
                  <button
                    key={tier}
                    type="button"
                    className={`tier-pick-btn tier-pick-btn--${tier}${isCurrent ? ' tier-pick-btn--active' : ''}`}
                    aria-pressed={isCurrent}
                    onClick={() => handleAssignTier(selectedGame.id, tier)}
                  >
                    {tier}
                  </button>
                );
              })}
            </div>

            {selectedGame.tier !== null && (
              <button
                type="button"
                className="btn-secondary tier-action-bar__btn"
                onClick={() => handleAssignTier(selectedGame.id, null)}
              >
                Sin clasificar
              </button>
            )}

            <button
              type="button"
              className="btn-secondary tier-action-bar__btn"
              onClick={() => onSelectGame(selectedGame)}
            >
              Ver ficha
            </button>

            <button
              type="button"
              className="btn-icon"
              aria-label="Cerrar selección"
              onClick={() => setSelectedGameId(null)}
            >
              <X size={18} aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      <div className="tier-board">
        {GAME_TIERS.map((tier) => {
          const tierGames = gamesByTier[tier];
          const isDragOver = dragOverTarget === tier;

          return (
            <div
              key={tier}
              className={`tier-row${isDragOver ? ' tier-row--drag-over' : ''}`}
            >
              <div className={`tier-row__label tier-row__label--${tier}`} aria-hidden="true">
                {tier}
              </div>

              <div
                className="tier-row__games"
                role="region"
                aria-label={`Nivel ${tier}`}
                onDragOver={(e) => handleDragOver(tier, e)}
                onDragLeave={(e) => handleDragLeave(tier, e)}
                onDrop={(e) => handleDrop(tier, e)}
              >
                {tierGames.map((game) => (
                  <TierTile
                    key={game.id}
                    game={game}
                    selected={selectedGameId === game.id}
                    dragging={draggingGameId === game.id}
                    onClick={() => handleSelectTile(game.id)}
                    onDragStart={(e) => handleDragStart(game.id, e)}
                    onDragEnd={handleDragEnd}
                  />
                ))}
              </div>
            </div>
          );
        })}
      </div>

      <section
        className={`tier-unranked${dragOverTarget === 'unranked' ? ' tier-unranked--drag-over' : ''}`}
        aria-label="Juegos sin clasificar"
        onDragOver={(e) => handleDragOver('unranked', e)}
        onDragLeave={(e) => handleDragLeave('unranked', e)}
        onDrop={(e) => handleDrop(null, e)}
      >
        <div className="tier-unranked__header">
          <div className="tier-unranked__title-group">
            <h2 className="tier-unranked__title">Sin clasificar</h2>
            <span className="tier-unranked__count tabular">{unrankedGames.length}</span>
          </div>
          <p className="tier-unranked__hint">
            Arrastra un juego a su nivel o púlsalo para clasificarlo.
          </p>
        </div>

        {unrankedGames.length > 0 && (
          <div className="tier-unranked__games">
            {unrankedGames.map((game) => (
              <TierTile
                key={game.id}
                game={game}
                selected={selectedGameId === game.id}
                dragging={draggingGameId === game.id}
                onClick={() => handleSelectTile(game.id)}
                onDragStart={(e) => handleDragStart(game.id, e)}
                onDragEnd={handleDragEnd}
              />
            ))}
          </div>
        )}
      </section>
    </section>
  );
}
