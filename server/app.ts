import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import {
  createGame,
  deleteGame,
  getStorageMode,
  readGames,
  updateGame,
  updateGameTier,
  validateGameInput,
  validateGameTierInput,
} from './storage.js';
import { searchGameCovers } from './coverSearch.js';
import { formatStorageError } from './storage/errors.js';

const app = express();

app.use(cors());
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, storage: getStorageMode() });
});

app.get('/api/games', async (_req, res) => {
  try {
    const games = await readGames();
    res.json(games);
  } catch (err) {
    console.error('[api/games]', err);
    res
      .status(500)
      .json({ error: formatStorageError(err, 'No se pudieron cargar los juegos.') });
  }
});

app.post('/api/games', async (req, res) => {
  const validated = validateGameInput(req.body);
  if (!validated.ok) {
    res.status(400).json({ error: validated.error });
    return;
  }
  try {
    const created = await createGame(validated.data);
    res.status(201).json(created);
  } catch (err) {
    console.error('[api/games]', err);
    res
      .status(500)
      .json({ error: formatStorageError(err, 'No se pudo guardar el juego.') });
  }
});

app.put('/api/games/:id', async (req, res) => {
  const validated = validateGameInput(req.body);
  if (!validated.ok) {
    res.status(400).json({ error: validated.error });
    return;
  }
  try {
    const updated = await updateGame(req.params.id, validated.data);
    if (!updated) {
      res.status(404).json({ error: 'Juego no encontrado.' });
      return;
    }
    res.json(updated);
  } catch (err) {
    console.error('[api/games]', err);
    res
      .status(500)
      .json({ error: formatStorageError(err, 'No se pudo actualizar el juego.') });
  }
});

app.patch('/api/games/:id/tier', async (req, res) => {
  const validated = validateGameTierInput(req.body);
  if (!validated.ok) {
    res.status(400).json({ error: validated.error });
    return;
  }
  try {
    const updated = await updateGameTier(req.params.id, validated.tier);
    if (!updated) {
      res.status(404).json({ error: 'Juego no encontrado.' });
      return;
    }
    res.json(updated);
  } catch (err) {
    console.error('[api/games/tier]', err);
    res
      .status(500)
      .json({ error: formatStorageError(err, 'No se pudo actualizar el tier del juego.') });
  }
});

app.delete('/api/games/:id', async (req, res) => {
  try {
    const removed = await deleteGame(req.params.id);
    if (!removed) {
      res.status(404).json({ error: 'Juego no encontrado.' });
      return;
    }
    res.status(204).end();
  } catch (err) {
    console.error('[api/games]', err);
    res
      .status(500)
      .json({ error: formatStorageError(err, 'No se pudo eliminar el juego.') });
  }
});

app.get('/api/covers/search', async (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q : '';
  if (q.trim().length < 2) {
    res.json([]);
    return;
  }
  try {
    const results = await searchGameCovers(q);
    res.json(results);
  } catch {
    res.status(500).json({ error: 'Error al buscar portadas.' });
  }
});

export default app;
