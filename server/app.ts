import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import {
  createGame,
  deleteGame,
  getStorageMode,
  readGames,
  updateGame,
  validateGameInput,
} from './storage.js';
import { searchGameCovers } from './coverSearch.js';
import {
  processAssistantTurn,
  validateAssistantTurnRequest,
} from './aiAssistant.js';

function formatStorageError(err: unknown, fallback: string): string {
  const errObj =
    err && typeof err === 'object' ? (err as Record<string, unknown>) : null;
  const code = typeof errObj?.code === 'string' ? errObj.code : '';
  const message =
    typeof errObj?.message === 'string' ? errObj.message.trim() : '';
  const lowerMessage = message.toLowerCase();
  const hasSecret = message.includes('sb_secret_') || message.includes('eyJ');
  const safeMessage = hasSecret ? '' : message;

  if (
    code === 'EROFS' ||
    lowerMessage.includes('read-only file system') ||
    (getStorageMode() === 'json' && Boolean(process.env.VERCEL))
  ) {
    return 'Faltan las variables SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY en Vercel (en Vercel no se puede escribir en games.json).';
  }

  if (code === '42501' || lowerMessage.includes('row-level security')) {
    return 'Permiso denegado por RLS en Supabase: asegúrate de usar la Secret key / service_role en SUPABASE_SERVICE_ROLE_KEY.';
  }

  if (
    code === '42P01' ||
    lowerMessage.includes('could not find the table')
  ) {
    return 'La tabla public.games no existe en Supabase. Ejecuta supabase/schema.sql en el SQL Editor.';
  }

  if (
    code === '42703' ||
    code === 'PGRST204' ||
    lowerMessage.includes('column')
  ) {
    return safeMessage
      ? `La estructura de la tabla public.games no coincide con el esquema esperado: ${safeMessage}`
      : 'La estructura de la tabla public.games no coincide con el esquema esperado.';
  }

  if (code === '23514') {
    return safeMessage
      ? `Algún valor no cumple las restricciones de la tabla (por ejemplo, valoraciones fuera de 1..5): ${safeMessage}`
      : 'Algún valor no cumple las restricciones de la tabla (por ejemplo, valoraciones fuera de 1..5).';
  }

  if (safeMessage) {
    return `${fallback} (${safeMessage})`;
  }

  return fallback;
}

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

export default app;
