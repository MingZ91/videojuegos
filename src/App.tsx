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
import type { AssistantDraft, Game, GameInput, SortOption } from './types';

export function App() {
  const [games, setGames] = useState<Game[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedPlatform, setSelectedPlatform] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('date-desc');

  const [activeGame, setActiveGame] = useState<Game | null>(null);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editingGame, setEditingGame] = useState<Game | null>(null);
  const [formDraft, setFormDraft] = useState<AssistantDraft | null>(null);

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

  const availablePlatforms = useMemo(() => {
    const unique = new Set<string>();
    for (const g of games) {
      if (g.platform.trim()) unique.add(g.platform.trim());
    }
    return Array.from(unique).sort((a, b) => a.localeCompare(b, 'es'));
  }, [games]);

  const filteredAndSortedGames = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = games.filter((g) => {
      const matchesName = !q || g.title.toLowerCase().includes(q);
      const matchesPlatform = !selectedPlatform || g.platform === selectedPlatform;
      return matchesName && matchesPlatform;
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === 'date-desc') {
        return b.playedDate.localeCompare(a.playedDate) || a.title.localeCompare(b.title, 'es');
      }
      if (sortBy === 'date-asc') {
        return a.playedDate.localeCompare(b.playedDate) || a.title.localeCompare(b.title, 'es');
      }
      if (sortBy === 'alpha-asc') {
        return a.title.localeCompare(b.title, 'es', { sensitivity: 'base' });
      }
      return b.title.localeCompare(a.title, 'es', { sensitivity: 'base' });
    });
  }, [games, searchQuery, selectedPlatform, sortBy]);

  function openNewGameAssistant() {
    setEditingGame(null);
    setFormDraft(null);
    setFormOpen(false);
    setAssistantOpen(true);
  }

  function handleSwitchToManual(draft: AssistantDraft) {
    setAssistantOpen(false);
    setEditingGame(null);
    setFormDraft(draft);
    setFormOpen(true);
  }

  function openEditGameForm(game: Game) {
    setActiveGame(null);
    setAssistantOpen(false);
    setFormDraft(null);
    setEditingGame(game);
    setFormOpen(true);
  }

  async function handleSaveGame(input: GameInput, id?: string) {
    if (id) {
      const updated = await updateGameApi(id, input);
      setGames((prev) => prev.map((g) => (g.id === id ? updated : g)));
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
        totalGames={games.length}
        visibleGames={filteredAndSortedGames.length}
        onAddGame={openNewGameAssistant}
      />

      <main className="workspace">
        <FilterBar
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          selectedPlatform={selectedPlatform}
          platforms={availablePlatforms}
          onPlatformChange={setSelectedPlatform}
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
            hasAnyGames={games.length > 0}
            onSelectGame={setActiveGame}
            onAddGame={openNewGameAssistant}
            onResetFilters={() => {
              setSearchQuery('');
              setSelectedPlatform('');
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
