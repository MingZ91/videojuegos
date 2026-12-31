import { useCallback, useEffect, useState } from 'react';
import {
  createGameApi,
  deleteGameApi,
  fetchGames,
  updateGameApi,
} from '../api/gamesApi';
import type { Game, GameInput } from '../types';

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

  return {
    games,
    loading,
    error,
    saveGame,
    deleteGame,
  };
}
