alter table public.profiles
  add column if not exists height_cm numeric(5,1),
  add column if not exists weight_is_confirmed boolean default false not null;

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
