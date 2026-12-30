import express from 'express';
import cors from 'cors';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  createGame,
  deleteGame,
  readGames,
  updateGame,
  validateGameInput,
} from './storage.js';
import { searchGameCovers } from './coverSearch.js';
import {
  processAssistantTurn,
  validateAssistantTurnRequest,
} from './aiAssistant.js';

const app = express();
const PORT = Number(process.env.PORT || 3001);

app.use(cors());
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

app.get('/api/games', async (_req, res) => {
  try {
    const games = await readGames();
    res.json(games);
  } catch {
    res.status(500).json({ error: 'No se pudieron cargar los juegos.' });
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
  } catch {
    res.status(500).json({ error: 'No se pudo guardar el juego.' });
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
  } catch {
    res.status(500).json({ error: 'No se pudo actualizar el juego.' });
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
  } catch {
    res.status(500).json({ error: 'No se pudo eliminar el juego.' });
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

app.post('/api/ai/game-assistant', async (req, res) => {
  const validated = validateAssistantTurnRequest(req.body);
  if (!validated.ok) {
    res.status(400).json({ error: validated.error });
    return;
  }
  try {
    const result = await processAssistantTurn(validated.data);
    res.status(200).json(result);
  } catch {
    res.status(500).json({ error: 'No se pudo procesar el turno del asistente.' });
  }
});

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.resolve(__dirname, '..', 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('*', (_req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

app.listen(PORT, () => {
  console.log(`API de videojuegos escuchando en http://localhost:${PORT}`);
});
