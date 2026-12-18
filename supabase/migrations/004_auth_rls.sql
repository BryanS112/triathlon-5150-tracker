-- ============================================================================
-- Migración 004: Endurecimiento de seguridad con Supabase Auth + RLS estricto
-- Proyecto: Triathlon 5150 Tracker
--
-- IMPORTANTE:
-- 1. Ejecuta primero `scripts/rebind-auth-user.sql` para vincular tus datos
--    existentes (user_id local 79a278d0-9e03-4a2f-96d8-1ad917f13ccf) a tu
--    usuario real en `auth.users`.
-- 2. Al activar esta migración, el rol `anon` (clave sb_publishable_*) pierde
--    acceso directo a todas las tablas, vistas y funciones personales.
-- ============================================================================

begin;

-- 1. Paridad de esquema (columnas Evolution Pro y disciplina 'study')
alter table public.completed_activities
  add column if not exists duration_sec integer check (duration_sec between 0 and 59),
  add column if not exists avg_speed_kmh numeric(5,2),
  add column if not exists calories_kcal integer check (calories_kcal >= 0),
  add column if not exists resistance_level text;

do $$
begin
  if exists (
    select 1
    from pg_constraint
    where conname = 'planned_sessions_discipline_check'
      and conrelid = 'public.planned_sessions'::regclass
  ) then
    alter table public.planned_sessions
      drop constraint planned_sessions_discipline_check;
  end if;

  alter table public.planned_sessions
    add constraint planned_sessions_discipline_check
    check (discipline in ('run', 'bike', 'swim', 'gym', 'brick', 'study', 'rest'));
end
$$;

-- 2. Revocar privilegios al rol anon y evitar que futuras tablas/secuencias los hereden
revoke usage on schema public from anon;
revoke all on all tables in schema public from anon;
revoke all on all sequences in schema public from anon;
revoke execute on all functions in schema public from anon;

alter default privileges in schema public revoke all on tables from anon;
alter default privileges in schema public revoke all on sequences from anon;
alter default privileges in schema public revoke execute on functions from anon;

-- Otorgar privilegios mínimos a authenticated
grant usage on schema public to authenticated;
grant select, insert, update, delete on
  public.profiles,
  public.training_phases,
  public.planned_sessions,
  public.completed_activities,
  public.gym_exercises,
  public.strength_sets,
  public.daily_wellness,
  public.training_zones
to authenticated;

-- En integration_connections, limitar SELECT a columnas no secretas
-- (access_token y refresh_token quedan reservados al servidor/service_role)
revoke all on public.integration_connections from anon, authenticated;
grant select (id, user_id, provider, expires_at, external_account_id, config, created_at, updated_at),
      insert (user_id, provider, expires_at, external_account_id, config),
      update (expires_at, external_account_id, config, updated_at),
      delete
  on public.integration_connections to authenticated;

-- 3. Habilitar Row Level Security (RLS) en todas las tablas de dominio
alter table public.profiles enable row level security;
alter table public.training_phases enable row level security;
alter table public.planned_sessions enable row level security;
alter table public.completed_activities enable row level security;
alter table public.gym_exercises enable row level security;
alter table public.strength_sets enable row level security;
alter table public.daily_wellness enable row level security;
alter table public.training_zones enable row level security;
alter table public.integration_connections enable row level security;

-- 4. Purgar dinámicamente cualquier política RLS heredada (evita bypass por políticas PERMISSIVE previas)
do $$
declare
  pol record;
begin
  for pol in
    select schemaname, tablename, policyname
    from pg_policies
    where schemaname = 'public'
      and tablename in (
        'profiles',
        'training_phases',
        'planned_sessions',
        'completed_activities',
        'gym_exercises',
        'strength_sets',
        'daily_wellness',
        'training_zones',
        'integration_connections'
      )
  loop
    execute format('drop policy if exists %I on %I.%I', pol.policyname, pol.schemaname, pol.tablename);
  end loop;
end
$$;

-- 5. Políticas RLS estrictas por propietario (auth.uid())

-- 5.1 profiles (id = auth.uid())
create policy "profiles_select_own" on public.profiles
  for select to authenticated
  using (id = auth.uid());

create policy "profiles_insert_own" on public.profiles
  for insert to authenticated
  with check (id = auth.uid());

create policy "profiles_update_own" on public.profiles
  for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

create policy "profiles_delete_own" on public.profiles
  for delete to authenticated
  using (id = auth.uid());

-- 5.2 Tablas con columna user_id estrictamente privada
do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'training_phases',
    'planned_sessions',
    'completed_activities',
    'strength_sets',
    'daily_wellness',
    'training_zones',
    'integration_connections'
  ]
  loop
    execute format(
      'create policy "%1$s_select_own" on public.%1$I for select to authenticated using (user_id = auth.uid())',
      tbl
    );
    execute format(
      'create policy "%1$s_insert_own" on public.%1$I for insert to authenticated with check (user_id = auth.uid())',
      tbl
    );
    execute format(
      'create policy "%1$s_update_own" on public.%1$I for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid())',
      tbl
    );
    execute format(
      'create policy "%1$s_delete_own" on public.%1$I for delete to authenticated using (user_id = auth.uid())',
      tbl
    );
  end loop;
end
$$;

-- 5.3 gym_exercises: lectura de ejercicios propios + catálogo global (user_id is null)
create policy "gym_exercises_select_own_or_global" on public.gym_exercises
  for select to authenticated
  using (user_id = auth.uid() or user_id is null);

create policy "gym_exercises_insert_own" on public.gym_exercises
  for insert to authenticated
  with check (user_id = auth.uid());

create policy "gym_exercises_update_own" on public.gym_exercises
  for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy "gym_exercises_delete_own" on public.gym_exercises
  for delete to authenticated
  using (user_id = auth.uid());

-- 6. Endurecer vistas heredadas de db/init.sql (evitar bypass de RLS por security_invoker=false)
do $$
declare
  v_name text;
begin
  foreach v_name in array array['workout_sessions', 'wellness_logs', 'integrations']
  loop
    if to_regclass(format('public.%I', v_name)) is not null then
      execute format('alter view public.%I set (security_invoker = true)', v_name);
      execute format('revoke all on public.%I from anon', v_name);
      if v_name = 'integrations' then
        execute format('revoke all on public.%I from authenticated', v_name);
      else
        execute format('grant select on public.%I to authenticated', v_name);
      end if;
    end if;
  end loop;
end
$$;

-- 7. Bloquear tabla local public.users si existe (en Supabase Auth se usa auth.users)
do $$
begin
  if to_regclass('public.users') is not null then
    execute 'revoke all on public.users from anon, authenticated';
    execute 'alter table public.users enable row level security';
  end if;
end
$$;

-- 8. Trigger automático para crear perfil al registrar nuevos usuarios en auth.users
create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, target_race_name, target_race_date)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1)),
    '5150 Cartagena',
    '2027-09-05'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_auth_user();

-- 9. Recargar caché de esquema de PostgREST
notify pgrst, 'reload schema';

commit;
