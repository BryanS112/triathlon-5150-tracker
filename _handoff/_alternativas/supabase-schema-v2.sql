-- ==============================================================================
-- TRIATHLON 5150 TRACKER — SUPABASE POSTGRESQL PRODUCTION SCHEMA
-- Architecture: Next.js (App Router) + Supabase Auth / PostgreSQL / Realtime
-- Theme Reference: Quiet Luxury Athletic Science
-- ==============================================================================

-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- ------------------------------------------------------------------------------
-- 1. ENUMS
-- ------------------------------------------------------------------------------
create type public.day_of_week as enum ('LUN', 'MAR', 'MIE', 'JUE', 'VIE', 'SAB', 'DOM');
create type public.discipline_type as enum ('GYM', 'RUN', 'BIKE', 'SWIM', 'REST', 'RECOVERY');
create type public.session_status as enum ('PENDING', 'COMPLETED', 'MISSED', 'REST_SCHEDULED');

-- ------------------------------------------------------------------------------
-- 2. USER PROFILES & ATHLETE PHYSIOLOGY
-- ------------------------------------------------------------------------------
create table public.profiles (
  id uuid references auth.users on delete cascade primary key,
  full_name text not null,
  competitive_category text default 'M 30-34',
  avatar_url text,
  weight_kg numeric(5,2) not null default 73.5,
  height_cm integer not null default 182,
  resting_hr integer not null default 48,
  max_hr integer not null default 186,
  cycling_ftp_watts integer not null default 285,
  running_threshold_pace interval not null default '00:03:55',
  swim_css_pace interval not null default '00:01:34',
  vo2_max numeric(4,1) default 61.4,
  created_at timestamptz default now() not null,
  updated_at timestamptz default now() not null
);

-- ------------------------------------------------------------------------------
-- 3. RACE TARGETS (5150 CARTAGENA DE INDIAS)
-- ------------------------------------------------------------------------------
create table public.race_goals (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references public.profiles(id) on delete cascade not null,
  event_name text default 'Triatlón Olímpico 5150 Cartagena' not null,
  target_date date not null default '2027-10-17',
  target_total_time interval not null default '02:15:00',
  target_swim_time interval default '00:25:00',
  target_t1_time interval default '00:02:00',
  target_bike_time interval default '01:05:00',
  target_t2_time interval default '00:01:30',
  target_run_time interval default '00:41:00',
  target_bike_power_watts integer default 245,
  climate_safety_margin_min integer default 3,
  created_at timestamptz default now() not null
);

-- ------------------------------------------------------------------------------
-- 4. WEEKLY SCHEDULE TEMPLATES (BASE MICROCICLE)
-- ------------------------------------------------------------------------------
create table public.weekly_schedule_templates (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references public.profiles(id) on delete cascade not null,
  day day_of_week not null,
  discipline discipline_type not null,
  session_title text not null,
  scheduled_time time default '16:30' not null,
  estimated_duration_min integer not null default 60,
  is_rest_day boolean default false not null,
  created_at timestamptz default now() not null,
  unique(user_id, day, discipline)
);

-- ------------------------------------------------------------------------------
-- 5. SCHEDULED & LOGGED WORKOUT SESSIONS (CALENDAR)
-- ------------------------------------------------------------------------------
create table public.workout_sessions (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references public.profiles(id) on delete cascade not null,
  scheduled_date date not null,
  discipline discipline_type not null,
  title text not null,
  description text,
  planned_duration_min integer not null,
  actual_duration_min integer,
  planned_distance_m numeric(10,2),
  actual_distance_m numeric(10,2),
  avg_heart_rate integer,
  avg_power_watts integer,
  avg_pace_per_km interval,
  rpe_score numeric(3,1), -- 1.0 to 10.0 scale
  status public.session_status not null default 'PENDING',
  notes text,
  completed_at timestamptz,
  created_at timestamptz default now() not null
);

create index idx_workout_sessions_user_date on public.workout_sessions(user_id, scheduled_date);
create index idx_workout_sessions_status on public.workout_sessions(status);

-- ------------------------------------------------------------------------------
-- 6. EXERCISE SET LOGS (STRENGTH / PUSH A / GYM)
-- ------------------------------------------------------------------------------
create table public.exercise_set_logs (
  id uuid default gen_random_uuid() primary key,
  session_id uuid references public.workout_sessions(id) on delete cascade not null,
  exercise_name text not null,
  set_number integer not null,
  target_reps integer not null,
  actual_reps integer,
  target_weight_kg numeric(6,2) not null,
  actual_weight_kg numeric(6,2),
  tempo text, -- e.g. '3-1-X-0'
  rpe numeric(3,1),
  completed boolean default false not null,
  created_at timestamptz default now() not null
);

create index idx_exercise_set_logs_session on public.exercise_set_logs(session_id);

-- ------------------------------------------------------------------------------
-- 7. ENDURANCE TELEMETRY DETAILS (BIKE, RUN, SWIM SPECIFIC)
-- ------------------------------------------------------------------------------
create table public.endurance_session_telemetry (
  id uuid default gen_random_uuid() primary key,
  session_id uuid references public.workout_sessions(id) on delete cascade not null unique,
  -- Cycling Metrics
  cda_estimate numeric(5,4), -- e.g. 0.2310 m^2
  normalized_power_watts integer,
  avg_cadence_rpm integer,
  elevation_gain_m integer,
  -- Running Metrics
  run_cadence_spm integer, -- e.g. 178
  vertical_oscillation_cm numeric(4,1), -- e.g. 7.8
  oxygen_economy_ml numeric(5,1), -- e.g. 208.0 ml O2/kg/km
  -- Swimming Metrics
  stroke_rate_cpm integer, -- e.g. 34
  swolf_score integer, -- e.g. 31
  water_environment text, -- 'pool' | 'open_water_bocagrande'
  created_at timestamptz default now() not null
);

-- ------------------------------------------------------------------------------
-- 8. DAILY RECOVERY & BIO-READINESS LOGS
-- ------------------------------------------------------------------------------
create table public.daily_recovery_logs (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references public.profiles(id) on delete cascade not null,
  log_date date not null,
  readiness_score integer check (readiness_score between 0 and 100),
  sleep_duration_min integer not null, -- e.g. 468 min (7h 48m)
  sleep_quality_score numeric(3,1), -- 1.0 to 10.0 scale
  morning_energy_score numeric(3,1), -- 1.0 to 10.0 scale
  muscle_fatigue_score numeric(3,1), -- 1.0 to 10.0 scale
  psychological_focus_score numeric(3,1), -- 1.0 to 10.0 scale
  resting_hr integer,
  hrv_rmssd integer,
  doms_locations text[], -- e.g. array['deltoides_anterior', 'pectoral']
  clinical_notes text,
  created_at timestamptz default now() not null,
  unique(user_id, log_date)
);

create index idx_recovery_logs_user_date on public.daily_recovery_logs(user_id, log_date);

-- ------------------------------------------------------------------------------
-- 9. TRAINING STREAKS & ADHERENCE TELEMETRY
-- ------------------------------------------------------------------------------
create table public.training_streaks (
  user_id uuid references public.profiles(id) on delete cascade primary key,
  current_streak integer default 0 not null,
  best_streak integer default 0 not null,
  last_evaluated_date date,
  protect_on_rest_days boolean default true not null,
  prevent_same_day_duplicates boolean default true not null,
  updated_at timestamptz default now() not null
);

-- ------------------------------------------------------------------------------
-- 10. ROW LEVEL SECURITY (RLS) POLICIES
-- ------------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.race_goals enable row level security;
alter table public.weekly_schedule_templates enable row level security;
alter table public.workout_sessions enable row level security;
alter table public.exercise_set_logs enable row level security;
alter table public.endurance_session_telemetry enable row level security;
alter table public.daily_recovery_logs enable row level security;
alter table public.training_streaks enable row level security;

-- PROFILES
create policy "Users can view their own profile" on public.profiles
  for select using (auth.uid() = id);
create policy "Users can update their own profile" on public.profiles
  for update using (auth.uid() = id);

-- RACE GOALS
create policy "Users can manage their race goals" on public.race_goals
  for all using (auth.uid() = user_id);

-- WEEKLY SCHEDULE
create policy "Users can manage their schedule templates" on public.weekly_schedule_templates
  for all using (auth.uid() = user_id);

-- WORKOUT SESSIONS
create policy "Users can manage their workout sessions" on public.workout_sessions
  for all using (auth.uid() = user_id);

-- EXERCISE SET LOGS
create policy "Users can manage their exercise set logs" on public.exercise_set_logs
  for all using (
    exists (
      select 1 from public.workout_sessions
      where workout_sessions.id = exercise_set_logs.session_id
      and workout_sessions.user_id = auth.uid()
    )
  );

-- ENDURANCE TELEMETRY
create policy "Users can manage their endurance telemetry" on public.endurance_session_telemetry
  for all using (
    exists (
      select 1 from public.workout_sessions
      where workout_sessions.id = endurance_session_telemetry.session_id
      and workout_sessions.user_id = auth.uid()
    )
  );

-- DAILY RECOVERY
create policy "Users can manage their recovery logs" on public.daily_recovery_logs
  for all using (auth.uid() = user_id);

-- TRAINING STREAKS
create policy "Users can view and update their training streaks" on public.training_streaks
  for all using (auth.uid() = user_id);

-- ------------------------------------------------------------------------------
-- 11. AUTOMATIC PROFILE CREATION TRIGGER ON AUTH SIGNUP
-- ------------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, full_name, avatar_url)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', 'Mateo Silva'),
    coalesce(new.raw_user_meta_data->>'avatar_url', null)
  );

  insert into public.training_streaks (user_id, current_streak, best_streak)
  values (new.id, 0, 0);

  return new;
end;
$$ language plpgsql security definer;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();
