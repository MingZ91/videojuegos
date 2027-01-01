-- Esquema de base de datos para Videojuegos en Supabase.
-- Copia y pega este script en el SQL Editor de tu proyecto de Supabase.

create table if not exists public.games (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  platform text not null,
  genre text not null default '',
  status text not null default 'played' check (status in ('played', 'playing', 'upcoming')),
  tier text check (tier in ('S', 'A', 'B', 'C', 'D')),
  played_date date,
  rating_gameplay smallint check (rating_gameplay between 1 and 5),
  rating_story smallint check (rating_story between 1 and 5),
  rating_music smallint check (rating_music between 1 and 5),
  notes text not null default '',
  cover_url text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists games_created_at_idx on public.games (created_at desc);
create index if not exists games_played_date_idx on public.games (played_date desc);
create index if not exists games_genre_idx on public.games (genre);

-- Activamos RLS para impedir accesos directos desde internet con la anon key por accidente.
-- Al conectar el servidor Express usando la service_role key no hace falta crear políticas públicas de RLS.
alter table public.games enable row level security;

-- Migración para tablas ya existentes:
alter table public.games
  add column if not exists status text not null default 'played'
  check (status in ('played', 'playing', 'upcoming'));
alter table public.games drop constraint if exists games_status_check;
alter table public.games
  add constraint games_status_check
  check (status in ('played', 'playing', 'upcoming'));
alter table public.games alter column played_date drop not null;
create index if not exists games_status_idx on public.games (status);
alter table public.games add column if not exists genre text not null default '';
create index if not exists games_genre_idx on public.games (genre);
alter table public.games alter column rating_gameplay drop not null;
alter table public.games alter column rating_story drop not null;
alter table public.games alter column rating_music drop not null;
alter table public.games
  add column if not exists tier text check (tier in ('S', 'A', 'B', 'C', 'D'));
