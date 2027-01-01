import { useCallback, useEffect, useState } from 'react';
import {
  createGameApi,
  deleteGameApi,
  fetchGames,
  updateGameApi,
  updateGameTierApi,
} from '../api/gamesApi';
import type { Game, GameInput, GameTier } from '../types';

export function useGames() {
  const [games, setGames] = useState<Game[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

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

  const saveGame = useCallback(async (input: GameInput, id?: string): Promise<Game> => {
    if (id) {
      const updated = await updateGameApi(id, input);
      setGames((prev) => prev.map((g) => (g.id === id ? updated : g)));
      return updated;
    }

    const created = await createGameApi(input);
    setGames((prev) => [created, ...prev]);
    return created;
  }, []);

  const deleteGame = useCallback(async (id: string): Promise<void> => {
    await deleteGameApi(id);
    setGames((prev) => prev.filter((g) => g.id !== id));
  }, []);

  const updateGameTier = useCallback(
    async (id: string, tier: GameTier | null): Promise<void> => {
      let previousGame: Game | undefined;
      setGames((prev) =>
        prev.map((g) => {
          if (g.id !== id) return g;
          previousGame = g;
          return { ...g, tier };
        }),
      );
      setError('');

      try {
        const updated = await updateGameTierApi(id, tier);
        setGames((prev) => prev.map((g) => (g.id === id ? updated : g)));
      } catch (err) {
        if (previousGame) {
          const rollback = previousGame;
          setGames((prev) => prev.map((g) => (g.id === id ? rollback : g)));
        }
        setError((err as Error).message || 'No se pudo actualizar el nivel del juego.');
      }
    },
    [],
  );

  return {
    games,
    loading,
    error,
    saveGame,
    deleteGame,
    updateGameTier,
  };
}
