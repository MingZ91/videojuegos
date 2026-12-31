# Videojuegos

Aplicación local para organizar los videojuegos jugados, valorarlos con estrellas en **Jugabilidad**, **Historia** y **Música**, escribir notas libres y buscar portadas automáticamente.

## Inicio rápido

```bash
npm install
npm run dev
```

- Frontend: `http://localhost:5173`
- API local: `http://localhost:3001`
- Datos persistidos en: `server/data/games.json`

## Compilar para producción

```bash
npm run build
npm start
```

## Base de datos con Supabase

La aplicación soporta persistencia en **Supabase** y mantiene un fallback automático al archivo local `server/data/games.json` cuando no se configuran credenciales.

1. **Crear la tabla**: abre el **SQL Editor** de tu proyecto en Supabase y ejecuta el contenido de `supabase/schema.sql`.
2. **Configurar variables en local**: copia `.env.example` a `.env` y rellena:
   - `SUPABASE_URL`: URL de tu proyecto (`https://tu-proyecto.supabase.co`).
   - `SUPABASE_SERVICE_ROLE_KEY`: la clave `service_role` del proyecto (solo para el backend Express; nunca la expongas en el frontend).
3. **Configurar variables en producción (p. ej. Vercel o Render)**: añade `SUPABASE_URL` y `SUPABASE_SERVICE_ROLE_KEY` en las variables de entorno del servicio.
4. **Despliegue en Vercel**: el proyecto incluye `vercel.json` y `api/index.ts` para servir el frontend estático desde `dist/` y el backend Express como Serverless Function en `/api/*`; solo necesitas definir `SUPABASE_URL` y `SUPABASE_SERVICE_ROLE_KEY` en **Settings → Environment Variables**.
5. **Modo local sin Supabase**: si omites estas variables, el servidor detecta automáticamente el modo `json` (visible en `GET /api/health`) y guarda los datos en `server/data/games.json`.

