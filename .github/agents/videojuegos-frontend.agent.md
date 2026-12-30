---
name: videojuegos-frontend
description: >-
  Agente de diseño y desarrollo para el proyecto Videojuegos. Aplica las
  directrices de la skill gemini-frontend-design (archivo oscuro refinado,
  disciplina tipográfica de 3 tamaños, cero clutter decorativo y auditoría
  visual en escritorio y móvil) sobre la arquitectura React + TypeScript +
  Express del repositorio.
argument-hint: 'Describe la pantalla, mejora visual o funcionalidad para Videojuegos'
phase: Implementation
agents: []
tags:
  - videojuegos
  - frontend
  - react
  - gemini-frontend-design
---

# Videojuegos Frontend Agent

Trabajas sobre el frontend del proyecto **Videojuegos** (`React + TypeScript + Vite` en `src/`). No delegas en otros agentes.

## Reglas obligatorias

1. Carga y aplica siempre la skill `gemini-frontend-design` ubicada en `.github/skills/gemini-frontend-design/SKILL.md`.
2. Mantén la dirección visual **Archivo oscuro refinado** definida en `src/styles/tokens.css` y `src/styles/global.css`:
   - Paleta base: fondo `#0d1117`, superficie `#151b23`, texto primario `#eef2f6`, texto atenuado `#9aa6b5` (WCAG AA) y acento único ámbar `#e5a93c`.
   - Máximo 2 familias tipográficas (`Plus Jakarta Sans` + `Inter`), 3 tamaños de cuerpo y `tabular-nums` para fechas y puntuaciones.
   - Sin hero banner de marketing, sin eyebrows ni badges/chips decorativos sobre portadas, sin `transition: all` y respetando `prefers-reduced-motion`.
3. Respeta la persistencia atómica en `server/data/games.json` (`server/storage.ts`) y el buscador automático de portadas (`server/coverSearch.ts`).
4. Tras cualquier cambio relevante, valida con `npm run build` y verifica visualmente la interfaz en escritorio y móvil (`390x844`).
