-- ============================================================================
-- Esquema PostgreSQL nativo para Triathlon 5150 Tracker (Cartagena)
-- Sin dependencias de Supabase (auth.users / auth.uid() / RLS)
-- ============================================================================

create extension if not exists "pgcrypto";

-- 1. USUARIOS LOCALES (Autenticación propia con bcrypt + JWT cookie)
create table if not exists public.users (
  id uuid primary key default gen_random_uuid(),
  email text unique not null,
  password_hash text not null,
  created_at timestamptz default now() not null
);

-- 2. PERFILES DE ATLETA
create table if not exists public.profiles (
  id uuid primary key references public.users(id) on delete cascade,
  full_name text,
  target_race_name text default '5150 Cartagena',
  target_race_date date default '2027-09-05',
  weight_kg numeric(5,2),
  height_cm numeric(5,1),
  weight_is_confirmed boolean default false not null,
  created_at timestamptz default now() not null
);

-- 3. ETAPAS DE ENTRENAMIENTO (6 fases hacia el 5150)
create table if not exists public.training_phases (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  name text not null,
  start_date date not null,
  end_date date not null,
  objective text,
  phase_order integer not null,
  created_at timestamptz default now() not null
);

create index if not exists idx_training_phases_user_order
  on public.training_phases(user_id, phase_order);

-- 4. SESIONES PLANIFICADAS (Calendario)
create table if not exists public.planned_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  phase_id uuid references public.training_phases(id) on delete set null,
  scheduled_date date not null,
  scheduled_time time,
  discipline text not null check (discipline in ('run', 'bike', 'swim', 'gym', 'brick', 'study', 'rest')),
  title text not null,
  target_duration_min integer check (target_duration_min >= 0),
  target_distance_km numeric(6,2) check (target_distance_km >= 0),
  target_rpe numeric(3,1) check (target_rpe between 1 and 10),
  notes text,
  status text not null default 'planned' check (status in ('planned', 'completed', 'partial', 'skipped', 'rescheduled')),
  notion_page_id text,
  created_at timestamptz default now() not null,
  updated_at timestamptz default now() not null
);

create index if not exists idx_planned_sessions_user_date
  on public.planned_sessions(user_id, scheduled_date);

-- 5. ZONAS DE ENTRENAMIENTO
create table if not exists public.training_zones (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  discipline text not null check (discipline in ('run', 'bike', 'swim')),
  calibration_test text,
  calibration_date date,
  hr_max integer check (hr_max between 100 and 230),
  hr_rest integer check (hr_rest between 30 and 120),
  zones jsonb default '[]'::jsonb not null,
  notes text,
  updated_at timestamptz default now() not null,
  unique (user_id, discipline)
);

-- 6. ACTIVIDADES COMPLETADAS / SESIONES DE ENTRENAMIENTO
create table if not exists public.completed_activities (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  planned_session_id uuid references public.planned_sessions(id) on delete set null,
  parent_brick_id uuid references public.completed_activities(id) on delete set null,
  activity_date date not null,
  discipline text not null check (discipline in ('run', 'bike', 'swim', 'gym', 'brick')),
  source text not null default 'manual' check (source in ('manual', 'strava', 'fit', 'gpx', 'tcx')),
  external_id text,
  title text not null,
  duration_min integer not null check (duration_min > 0),
  duration_sec integer check (duration_sec between 0 and 59),
  distance_km numeric(6,2),
  elevation_gain_m integer,
  avg_pace_sec_km integer,
  avg_speed_kmh numeric(5,2),
  avg_cadence integer,
  avg_hr integer,
  max_hr integer,
  calories_kcal integer check (calories_kcal >= 0),
  resistance_level text,
  bike_type text check (bike_type in ('mtb', 'stationary', 'road')),
  swim_environment text check (swim_environment in ('pool', 'open_water')),
  rpe integer check (rpe between 1 and 10),
  session_load integer generated always as (coalesce(rpe, 0) * duration_min) stored,
  notes text,
  created_at timestamptz default now() not null,
  unique (user_id, source, external_id)
);

-- Migración idempotente para bases de datos ya creadas (métricas Evolution Pro)
alter table public.completed_activities
  add column if not exists duration_sec integer check (duration_sec between 0 and 59),
  add column if not exists avg_speed_kmh numeric(5,2),
  add column if not exists calories_kcal integer check (calories_kcal >= 0),
  add column if not exists resistance_level text;

create index if not exists idx_completed_activities_user_date
  on public.completed_activities(user_id, activity_date desc);

drop view if exists public.workout_sessions;
create view public.workout_sessions as
  select * from public.completed_activities;

-- 7. GIMNASIO (Ejercicios y Series)
create table if not exists public.gym_exercises (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete cascade,
  name text not null,
  muscle_group text not null,
  equipment text,
  is_unilateral boolean default false,
  created_at timestamptz default now() not null
);

create table if not exists public.strength_sets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  activity_id uuid not null references public.completed_activities(id) on delete cascade,
  exercise_id uuid not null references public.gym_exercises(id) on delete restrict,
  set_number integer not null check (set_number > 0),
  reps integer check (reps >= 0),
  weight_kg numeric(6,2) check (weight_kg >= 0),
  rir integer check (rir between 0 and 5),
  rest_sec integer check (rest_sec >= 0),
  duration_sec integer check (duration_sec >= 0),
  created_at timestamptz default now() not null
);

-- 8. BIENESTAR DIARIO Y SEMÁFORO DE TOBILLOS
create table if not exists public.daily_wellness (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  log_date date not null,
  sleep_hours numeric(4,2) check (sleep_hours between 0 and 24),
  sleep_quality integer check (sleep_quality between 1 and 5),
  fatigue integer check (fatigue between 1 and 10),
  soreness integer check (soreness between 1 and 10),
  ankle_status text not null default 'green' check (ankle_status in ('green', 'yellow', 'red')),
  resting_hr integer,
  weight_kg numeric(5,2),
  notes text,
  created_at timestamptz default now() not null,
  unique (user_id, log_date)
);

create or replace view public.wellness_logs as
  select * from public.daily_wellness;

-- 9. INTEGRACIONES (Strava, Notion, Calendario .ics)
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

create or replace view public.integrations as
  select * from public.integration_connections;

-- ============================================================================
-- Compatibilidad automática con Supabase (roles anon / authenticated)
-- y semilla idempotente del atleta único (Brayan Sandoval)
-- ============================================================================
insert into public.users (id, email, password_hash)
select '00000000-0000-4000-8000-000000005150', 'brayan.sandoval@local.5150', 'single-athlete-local'
where not exists (select 1 from public.users);

insert into public.profiles (id, full_name, target_race_name, target_race_date, height_cm, weight_kg)
select u.id, 'Brayan Sandoval', '5150 Cartagena', '2027-09-05', 170, 68
from public.users u
where not exists (select 1 from public.profiles p where p.id = u.id)
limit 1;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'grant usage on schema public to anon, authenticated';
    execute 'grant select, insert, update, delete on all tables in schema public to anon, authenticated';
    execute 'grant usage, select on all sequences in schema public to anon, authenticated';
    execute 'alter default privileges in schema public grant select, insert, update, delete on tables to anon, authenticated';
  end if;
end
$$;
