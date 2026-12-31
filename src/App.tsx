import { useEffect, useMemo, useState } from 'react';
import {
  createGameApi,
  deleteGameApi,
  fetchGames,
  updateGameApi,
} from './api/gamesApi';
import { FilterBar } from './components/FilterBar';
import { GameAssistantModal } from './components/GameAssistantModal';
import { GameDetailDrawer } from './components/GameDetailDrawer';
import { GameFormModal } from './components/GameFormModal';
import { GameGrid } from './components/GameGrid';
import { Header } from './components/Header';
import {
  getAverageRating,
  type AssistantDraft,
  type Game,
  type GameInput,
  type GameStatus,
  type RatingFilterOption,
  type SortOption,
} from './types';

export function App() {
  const [games, setGames] = useState<Game[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [activeTab, setActiveTab] = useState<GameStatus>('played');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedPlatform, setSelectedPlatform] = useState('');
  const [selectedGenre, setSelectedGenre] = useState('');
  const [selectedRating, setSelectedRating] = useState<RatingFilterOption>('');
  const [sortBy, setSortBy] = useState<SortOption>('date-desc');

  const [activeGame, setActiveGame] = useState<Game | null>(null);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editingGame, setEditingGame] = useState<Game | null>(null);
  const [formDraft, setFormDraft] = useState<AssistantDraft | null>(null);
  const [formTargetStatus, setFormTargetStatus] = useState<GameStatus>('played');

  useEffect(() => {
    let active = true;
    fetchGames()
      .then((data) => {
        if (!active) return;
        setGames(data);
        setError('');
      })
      .catch((err) => {
        if (!active) return;
        setError((err as Error).message || 'No se pudieron cargar los videojuegos.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const playedGames = useMemo(
    () => games.filter((g) => g.status !== 'upcoming'),
    [games],
  );

  const upcomingGames = useMemo(
    () => games.filter((g) => g.status === 'upcoming'),
    [games],
  );

  const sectionGames = activeTab === 'upcoming' ? upcomingGames : playedGames;

  const availablePlatforms = useMemo(() => {
    const unique = new Set<string>();
    for (const g of sectionGames) {
      if (g.platform.trim()) unique.add(g.platform.trim());
    }
    return Array.from(unique).sort((a, b) => a.localeCompare(b, 'es'));
  }, [sectionGames]);

  const availableGenres = useMemo(() => {
    const unique = new Set<string>();
    for (const g of sectionGames) {
      const genre = (g.genre ?? '').trim();
      if (genre) unique.add(genre);
    }
    return Array.from(unique).sort((a, b) => a.localeCompare(b, 'es'));
  }, [sectionGames]);

  const filteredAndSortedGames = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = sectionGames.filter((g) => {
      const matchesName = !q || g.title.toLowerCase().includes(q);
      const matchesPlatform = !selectedPlatform || g.platform === selectedPlatform;
      const matchesGenre = !selectedGenre || (g.genre ?? '').trim() === selectedGenre;
      let matchesRating = true;
      if (activeTab === 'played' && selectedRating) {
        const avg = getAverageRating(g.ratings);
        if (selectedRating === '4.5') matchesRating = avg >= 4.5;
        else if (selectedRating === '4') matchesRating = avg >= 4;
        else if (selectedRating === '3') matchesRating = avg >= 3;
        else if (selectedRating === 'under-3') matchesRating = avg < 3;
      }
      return matchesName && matchesPlatform && matchesGenre && matchesRating;
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === 'date-desc') {
        if (activeTab === 'upcoming') {
          return (
            (b.createdAt || '').localeCompare(a.createdAt || '') ||
            a.title.localeCompare(b.title, 'es')
          );
        }
        return b.playedDate.localeCompare(a.playedDate) || a.title.localeCompare(b.title, 'es');
      }
      if (sortBy === 'date-asc') {
        if (activeTab === 'upcoming') {
          return (
            (a.createdAt || '').localeCompare(b.createdAt || '') ||
            a.title.localeCompare(b.title, 'es')
          );
        }
        return a.playedDate.localeCompare(b.playedDate) || a.title.localeCompare(b.title, 'es');
      }
      if (sortBy === 'alpha-asc') {
        return a.title.localeCompare(b.title, 'es', { sensitivity: 'base' });
      }
      return b.title.localeCompare(a.title, 'es', { sensitivity: 'base' });
    });
  }, [sectionGames, searchQuery, selectedPlatform, selectedGenre, selectedRating, sortBy, activeTab]);

  function handleTabChange(nextTab: GameStatus) {
    if (nextTab === activeTab) return;
    setActiveTab(nextTab);
    setSelectedPlatform('');
    setSelectedGenre('');
    setSelectedRating('');
  }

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
    if (id) {
      const updated = await updateGameApi(id, input);
      setGames((prev) => prev.map((g) => (g.id === id ? updated : g)));
      if (updated.status !== 'upcoming' && activeTab === 'upcoming') {
        setActiveTab('played');
        setSelectedPlatform('');
        setSelectedGenre('');
        setSelectedRating('');
      }
      setActiveGame(updated);
    } else {
      const created = await createGameApi(input);
      setGames((prev) => [created, ...prev]);
    }
  }

  async function handleDeleteGame(game: Game) {
    await deleteGameApi(game.id);
    setGames((prev) => prev.filter((g) => g.id !== game.id));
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
            onResetFilters={() => {
              setSearchQuery('');
              setSelectedPlatform('');
              setSelectedGenre('');
              setSelectedRating('');
            }}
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
