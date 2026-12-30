# Videojuegos — Instrucciones del repositorio

## Resumen técnico
Aplicación local para organizar videojuegos jugados, valorarlos con estrellas en **Jugabilidad**, **Historia** y **Música**, guardar notas de texto libre y buscar portadas automáticamente.

- **Frontend**: React 19 + TypeScript + Vite (`src/`, puerto `5173`, proxy `/api` → `http://localhost:3001`).
- **Backend**: Node + Express (`server/`, puerto `3001`).
- **Persistencia**: archivo JSON local con escritura atómica (`server/data/games.json`).
- **Portadas automáticas**: `/api/covers/search?q=...` combinando Steam Store (`library_600x900_2x.jpg`) y Wikipedia (`pilicense=any`).

## Mapa de archivos clave
- `server/index.ts`: endpoints REST (`/api/health`, `/api/games`, `/api/covers/search`) y servicio estático de `dist/`.
- `server/storage.ts`: tipos de servidor, `validateGameInput` y CRUD atómico sobre `server/data/games.json`.
- `server/coverSearch.ts`: resolución de portadas verticales de Steam y respaldo de Wikipedia.
- `src/types.ts`: modelo `Game`, `GameInput`, `SortOption`, `DEFAULT_PLATFORMS` y helpers de media/fecha.
- `src/api/gamesApi.ts`: cliente HTTP del frontend.
- `src/styles/tokens.css` y `src/styles/global.css`: sistema de diseño **Archivo oscuro refinado** según `.github/skills/gemini-frontend-design/SKILL.md`.
- `src/components/`: `Header`, `FilterBar`, `GameGrid`, `GameCard`, `StarRating`, `GameDetailDrawer`, `GameFormModal`.

## Convenciones obligatorias
- **Diseño frontal (`gemini-frontend-design`)**: paleta archivo oscuro (`#0d1117`, `#151b23`, `#eef2f6`, `#9aa6b5`, acento único `#e5a93c`), máximo 2 familias (`Plus Jakarta Sans` + `Inter`), disciplina de 3 tamaños de cuerpo con `tabular-nums`, cero badges/chips decorativos sobre portadas, sin hero banner de marketing, sin `transition: all`, y soporte `@media (prefers-reduced-motion: reduce)`.
- **Contrato compartido**: cualquier cambio en el modelo `Game` debe mantenerse sincronizado entre `server/storage.ts` y `src/types.ts`.
- **Red local**: mantener `.npmrc` con `registry=https://registry.npmjs.org/`, `proxy=null` y `https-proxy=null` para que `npm install` funcione sin bloqueo del proxy corporativo.

## Comandos
- Desarrollo: `npm run dev`
- Compilación y chequeo de tipos: `npm run build`
- Producción: `npm start`

## Agentes del repositorio
Usa **`videojuegos-orchestrator`** como punto de entrada por defecto. Coordina a:
- `videojuegos-frontend`: UI, CSS, componentes React y cumplimiento de `gemini-frontend-design`.
- `videojuegos-backend`: Express, persistencia JSON, validación y buscador de portadas.
- `videojuegos-reviewer`: revisión de código y auditoría visual (solo lectura).
- `videojuegos-qa`: build, pruebas de API y verificación end-to-end en navegador (escritorio y móvil).
