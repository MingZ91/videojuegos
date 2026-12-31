import { useState } from 'react';
import { FilterBar } from './components/FilterBar';
import { GameAssistantModal } from './components/GameAssistantModal';
import { GameDetailDrawer } from './components/GameDetailDrawer';
import { GameFormModal } from './components/GameFormModal';
import { GameGrid } from './components/GameGrid';
import { Header } from './components/Header';
import { useGameFilters } from './hooks/useGameFilters';
import { useGames } from './hooks/useGames';
import type {
  AssistantDraft,
  Game,
  GameInput,
  GameStatus,
} from './types';

export function App() {
  const { games, loading, error, saveGame, deleteGame } = useGames();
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

  const [activeGame, setActiveGame] = useState<Game | null>(null);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editingGame, setEditingGame] = useState<Game | null>(null);
  const [formDraft, setFormDraft] = useState<AssistantDraft | null>(null);
  const [formTargetStatus, setFormTargetStatus] = useState<GameStatus>('played');

  function openNewGameAssistant() {
    setEditingGame(null);
    setFormDraft(null);
    setFormOpen(false);
    setAssistantOpen(true);
  }

  function openNewUpcomingForm() {
    setActiveGame(null);
    setAssistantOpen(false);
    setEditingGame(null);
    setFormDraft(null);
    setFormTargetStatus('upcoming');
    setFormOpen(true);
  }

  function handlePrimaryAddAction() {
    if (activeTab === 'upcoming') {
      openNewUpcomingForm();
    } else {
      openNewGameAssistant();
    }
  }

  function handleSwitchToManual(draft: AssistantDraft) {
    setAssistantOpen(false);
    setEditingGame(null);
    setFormDraft(draft);
    setFormTargetStatus('played');
    setFormOpen(true);
  }

  function openEditGameForm(game: Game) {
    setActiveGame(null);
    setAssistantOpen(false);
    setFormDraft(null);
    setEditingGame(game);
    setFormTargetStatus(game.status === 'upcoming' ? 'upcoming' : 'played');
    setFormOpen(true);
  }

  function openMarkAsPlayedForm(game: Game) {
    setActiveGame(null);
    setAssistantOpen(false);
    setFormDraft(null);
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
        </div>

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

        {error && <div className="status-banner">{error}</div>}

        {loading ? (
          <div className="empty-state">
            <p className="empty-state__text">Cargando tu biblioteca...</p>
          </div>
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

      {assistantOpen && (
        <GameAssistantModal
          onClose={() => setAssistantOpen(false)}
          onSave={(input) => handleSaveGame(input)}
          onSwitchToManual={handleSwitchToManual}
        />
      )}

      {formOpen && (
        <GameFormModal
          initialGame={editingGame}
          initialDraft={formDraft}
          targetStatus={formTargetStatus}
          onClose={() => {
            setFormOpen(false);
            setEditingGame(null);
            setFormDraft(null);
          }}
          onSave={handleSaveGame}
        />
      )}
    </>
  );
}

export default App;
