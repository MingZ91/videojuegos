import { getStorageMode } from '../storage.js';

export function formatStorageError(err: unknown, fallback: string): string {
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
