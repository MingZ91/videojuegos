import { useMemo, useState } from 'react';
import { FilterBar } from './components/FilterBar';
import { GameDetailDrawer } from './components/GameDetailDrawer';
import { GameFormModal } from './components/GameFormModal';
import { GameGrid } from './components/GameGrid';
import { Header } from './components/Header';
import { TierListView } from './components/TierListView';
import { useGameFilters } from './hooks/useGameFilters';
import { useGames } from './hooks/useGames';
import type { Game, GameInput, GameStatus } from './types';

export function App() {
  const { games, loading, error, saveGame, deleteGame, updateGameTier } = useGames();
  const {
    activeTab,
    searchQuery,
    setSearchQuery,
    selectedPlatform,
    setSelectedPlatform,
    selectedGenre,
    setSelectedGenre,
    selectedRating,
    setSelectedRating,
    sortBy,
    setSortBy,
    resetFilters,
    handleTabChange,
    playedGames,
    upcomingGames,
    sectionGames,
    availablePlatforms,
    availableGenres,
    filteredAndSortedGames,
  } = useGameFilters(games);

  const rankedGames = useMemo(
    () => playedGames.filter((g) => g.tier !== null).length,
    [playedGames],
  );

  const [activeGame, setActiveGame] = useState<Game | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editingGame, setEditingGame] = useState<Game | null>(null);
  const [formTargetStatus, setFormTargetStatus] = useState<GameStatus>('played');

  function handlePrimaryAddAction() {
    setActiveGame(null);
    setEditingGame(null);
    setFormTargetStatus(activeTab === 'upcoming' ? 'upcoming' : 'played');
    setFormOpen(true);
  }

  function openEditGameForm(game: Game) {
    setActiveGame(null);
    setEditingGame(game);
    setFormTargetStatus(game.status === 'upcoming' ? 'upcoming' : 'played');
    setFormOpen(true);
  }

  function openMarkAsPlayedForm(game: Game) {
    setActiveGame(null);
    setEditingGame(game);
    setFormTargetStatus('played');
    setFormOpen(true);
  }

  async function handleSaveGame(input: GameInput, id?: string) {
    const saved = await saveGame(input, id);
    if (id) {
      if (saved.status !== 'upcoming' && activeTab === 'upcoming') {
        handleTabChange('played');
      }
      setActiveGame(saved);
    }
  }

  async function handleDeleteGame(game: Game) {
    await deleteGame(game.id);
    setActiveGame(null);
  }

  return (
    <>
      <Header
        activeTab={activeTab}
        totalGames={sectionGames.length}
        visibleGames={filteredAndSortedGames.length}
        rankedGames={rankedGames}
        onAddGame={handlePrimaryAddAction}
      />

      <main className="workspace">
        <div className="section-tabs" role="tablist" aria-label="Secciones de la biblioteca">
          <button
            type="button"
            role="tab"
            id="tab-played"
            aria-selected={activeTab === 'played'}
            className={`section-tab ${activeTab === 'played' ? 'section-tab--active' : ''}`}
            onClick={() => handleTabChange('played')}
          >
            <span>Jugados</span>
            <span className="section-tab__count tabular">{playedGames.length}</span>
          </button>
          <button
            type="button"
            role="tab"
            id="tab-upcoming"
            aria-selected={activeTab === 'upcoming'}
            className={`section-tab ${activeTab === 'upcoming' ? 'section-tab--active' : ''}`}
            onClick={() => handleTabChange('upcoming')}
          >
            <span>Próximos juegos</span>
            <span className="section-tab__count tabular">{upcomingGames.length}</span>
          </button>
          <button
            type="button"
            role="tab"
            id="tab-tierlist"
            aria-selected={activeTab === 'tierlist'}
            className={`section-tab ${activeTab === 'tierlist' ? 'section-tab--active' : ''}`}
            onClick={() => handleTabChange('tierlist')}
          >
            <span>Tier List</span>
            <span className="section-tab__count tabular">{playedGames.length}</span>
          </button>
        </div>

        {activeTab !== 'tierlist' && (
          <FilterBar
            section={activeTab}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            selectedPlatform={selectedPlatform}
            platforms={availablePlatforms}
            onPlatformChange={setSelectedPlatform}
            selectedGenre={selectedGenre}
            genres={availableGenres}
            onGenreChange={setSelectedGenre}
            selectedRating={selectedRating}
            onRatingChange={setSelectedRating}
            sortBy={sortBy}
            onSortChange={setSortBy}
          />
        )}

        {error && <div className="status-banner">{error}</div>}

        {loading ? (
          <div className="empty-state">
            <p className="empty-state__text">Cargando tu biblioteca...</p>
          </div>
        ) : activeTab === 'tierlist' ? (
          <TierListView
            games={playedGames}
            onChangeTier={updateGameTier}
            onSelectGame={setActiveGame}
            onAddGame={handlePrimaryAddAction}
          />
        ) : (
          <GameGrid
            games={filteredAndSortedGames}
            hasAnyGames={sectionGames.length > 0}
            section={activeTab}
            onSelectGame={setActiveGame}
            onAddGame={handlePrimaryAddAction}
            onResetFilters={resetFilters}
          />
        )}
      </main>

      {activeGame && (
        <GameDetailDrawer
          game={activeGame}
          onClose={() => setActiveGame(null)}
          onEdit={openEditGameForm}
          onDelete={handleDeleteGame}
          onMarkAsPlayed={openMarkAsPlayedForm}
        />
      )}

      {formOpen && (
        <GameFormModal
          initialGame={editingGame}
          targetStatus={formTargetStatus}
          onClose={() => {
            setFormOpen(false);
            setEditingGame(null);
          }}
          onSave={handleSaveGame}
        />
      )}
    </>
  );
}

export default App;
