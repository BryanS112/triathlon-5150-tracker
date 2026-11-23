-- Migración 002: Integraciones (Strava, Notion, Calendario .ics)
-- Referencia de la migración ya ejecutada en Supabase.

create table if not exists public.integration_connections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  provider text not null check (provider in ('strava', 'notion', 'calendar_ics')),
  access_token text,
  refresh_token text,
  expires_at timestamptz,
  external_account_id text,
  config jsonb default '{}'::jsonb not null,
  created_at timestamptz default now() not null,
  updated_at timestamptz default now() not null,
  unique (user_id, provider)
);

alter table public.planned_sessions
  add column if not exists notion_page_id text;
