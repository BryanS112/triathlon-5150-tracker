-- ============================================================================
-- Script: scripts/rebind-auth-user.sql
-- Propósito: Reasignar todos los registros del atleta único local
--            (79a278d0-9e03-4a2f-96d8-1ad917f13ccf) a tu usuario real en
--            Supabase Auth (`auth.users`) antes de activar 004_auth_rls.sql.
--
-- USO EN SUPABASE SQL EDITOR:
-- 1. Crea tu cuenta en Supabase -> Authentication -> Users -> Add user.
-- 2. Reemplaza 'TU_EMAIL_EN_SUPABASE_AUTH' por el correo real de ese usuario.
-- 3. Ejecuta este script completo. Si algo falla, la transacción hace rollback.
-- ============================================================================

begin;

do $$
declare
  v_old_uid uuid := '79a278d0-9e03-4a2f-96d8-1ad917f13ccf';
  v_target_email text := 'TU_EMAIL_EN_SUPABASE_AUTH';
  v_new_uid uuid;
begin
  if v_target_email = 'TU_EMAIL_EN_SUPABASE_AUTH' then
    raise exception 'Debes reemplazar TU_EMAIL_EN_SUPABASE_AUTH por tu correo real en auth.users.';
  end if;

  select id
    into v_new_uid
    from auth.users
   where lower(email) = lower(v_target_email)
   limit 1;

  if v_new_uid is null then
    raise exception 'No se encontró ningún usuario en auth.users con el correo: %', v_target_email;
  end if;

  if v_new_uid = v_old_uid then
    raise notice 'El usuario de auth.users ya coincide con %; no se requieren cambios.', v_old_uid;
    return;
  end if;

  -- 1. Crear o actualizar el perfil destino conservando los datos y weight_is_confirmed
  insert into public.profiles (
    id,
    full_name,
    target_race_name,
    target_race_date,
    weight_kg,
    height_cm,
    weight_is_confirmed
  )
  select
    v_new_uid,
    coalesce(p.full_name, 'Brayan Sandoval'),
    coalesce(p.target_race_name, '5150 Cartagena'),
    coalesce(p.target_race_date, date '2027-09-05'),
    p.weight_kg,
    p.height_cm,
    coalesce(p.weight_is_confirmed, false)
  from public.profiles p
  where p.id = v_old_uid
  on conflict (id) do update set
    full_name = coalesce(excluded.full_name, public.profiles.full_name),
    target_race_name = coalesce(excluded.target_race_name, public.profiles.target_race_name),
    target_race_date = coalesce(excluded.target_race_date, public.profiles.target_race_date),
    weight_kg = coalesce(excluded.weight_kg, public.profiles.weight_kg),
    height_cm = coalesce(excluded.height_cm, public.profiles.height_cm),
    weight_is_confirmed = (public.profiles.weight_is_confirmed or excluded.weight_is_confirmed);

  -- Si no existía fila con v_old_uid, asegurar perfil mínimo para v_new_uid
  insert into public.profiles (id, full_name, target_race_name, target_race_date)
  values (v_new_uid, 'Brayan Sandoval', '5150 Cartagena', date '2027-09-05')
  on conflict (id) do nothing;

  -- 2. Reasignar claves foráneas en tablas sin colisiones UNIQUE por user_id
  update public.training_phases
     set user_id = v_new_uid
   where user_id = v_old_uid;

  update public.planned_sessions
     set user_id = v_new_uid
   where user_id = v_old_uid;

  update public.gym_exercises
     set user_id = v_new_uid
   where user_id = v_old_uid;

  -- 3. completed_activities: resolver colisiones UNIQUE (user_id, source, external_id)
  --    re-apuntando FKs hijas (parent_brick_id y strength_sets.activity_id) antes de borrar duplicados
  update public.completed_activities child
     set parent_brick_id = c_old.id
    from public.completed_activities c_new
    join public.completed_activities c_old
      on c_old.user_id = v_old_uid
     and c_old.source = c_new.source
     and c_old.external_id = c_new.external_id
   where c_new.user_id = v_new_uid
     and c_new.external_id is not null
     and child.parent_brick_id = c_new.id;

  update public.strength_sets ss
     set activity_id = c_old.id
    from public.completed_activities c_new
    join public.completed_activities c_old
      on c_old.user_id = v_old_uid
     and c_old.source = c_new.source
     and c_old.external_id = c_new.external_id
   where c_new.user_id = v_new_uid
     and c_new.external_id is not null
     and ss.activity_id = c_new.id;

  delete from public.completed_activities c_new
   where c_new.user_id = v_new_uid
     and c_new.external_id is not null
     and exists (
       select 1
         from public.completed_activities c_old
        where c_old.user_id = v_old_uid
          and c_old.source = c_new.source
          and c_old.external_id = c_new.external_id
     );

  update public.completed_activities
     set user_id = v_new_uid
   where user_id = v_old_uid;

  update public.strength_sets
     set user_id = v_new_uid
   where user_id = v_old_uid;

  -- 4. daily_wellness: fusionar campos no nulos antes de resolver colisiones UNIQUE (user_id, log_date)
  update public.daily_wellness w_old
     set sleep_hours   = coalesce(w_old.sleep_hours, w_new.sleep_hours),
         sleep_quality = coalesce(w_old.sleep_quality, w_new.sleep_quality),
         fatigue       = coalesce(w_old.fatigue, w_new.fatigue),
         soreness      = coalesce(w_old.soreness, w_new.soreness),
         resting_hr    = coalesce(w_old.resting_hr, w_new.resting_hr),
         weight_kg     = coalesce(w_old.weight_kg, w_new.weight_kg),
         notes         = coalesce(w_old.notes, w_new.notes)
    from public.daily_wellness w_new
   where w_old.user_id = v_old_uid
     and w_new.user_id = v_new_uid
     and w_old.log_date = w_new.log_date;

  delete from public.daily_wellness w_new
   where w_new.user_id = v_new_uid
     and exists (
       select 1
         from public.daily_wellness w_old
        where w_old.user_id = v_old_uid
          and w_old.log_date = w_new.log_date
     );

  update public.daily_wellness
     set user_id = v_new_uid
   where user_id = v_old_uid;

  -- 5. training_zones: en caso de colisión UNIQUE (user_id, discipline), conservar la más reciente por updated_at
  delete from public.training_zones z_old
   where z_old.user_id = v_old_uid
     and exists (
       select 1
         from public.training_zones z_new
        where z_new.user_id = v_new_uid
          and z_new.discipline = z_old.discipline
          and z_new.updated_at > z_old.updated_at
     );

  delete from public.training_zones z_new
   where z_new.user_id = v_new_uid
     and exists (
       select 1
         from public.training_zones z_old
        where z_old.user_id = v_old_uid
          and z_old.discipline = z_new.discipline
     );

  update public.training_zones
     set user_id = v_new_uid
   where user_id = v_old_uid;

  -- 6. integration_connections: en caso de colisión UNIQUE (user_id, provider), conservar la más reciente por updated_at
  delete from public.integration_connections i_old
   where i_old.user_id = v_old_uid
     and exists (
       select 1
         from public.integration_connections i_new
        where i_new.user_id = v_new_uid
          and i_new.provider = i_old.provider
          and i_new.updated_at > i_old.updated_at
     );

  delete from public.integration_connections i_new
   where i_new.user_id = v_new_uid
     and exists (
       select 1
         from public.integration_connections i_old
        where i_old.user_id = v_old_uid
          and i_old.provider = i_new.provider
     );

  update public.integration_connections
     set user_id = v_new_uid
   where user_id = v_old_uid;

  -- 7. Eliminar el perfil antiguo ya vacío
  delete from public.profiles
   where id = v_old_uid;

  raise notice 'Migración completada: % -> %', v_old_uid, v_new_uid;
end
$$;

-- Verificación completa de conteos por usuario tras la reasignación
select
  p.id,
  p.full_name,
  (select count(*) from public.training_phases where user_id = p.id) as phases,
  (select count(*) from public.planned_sessions where user_id = p.id) as planned_sessions,
  (select count(*) from public.completed_activities where user_id = p.id) as completed_activities,
  (select count(*) from public.gym_exercises where user_id = p.id) as gym_exercises,
  (select count(*) from public.strength_sets where user_id = p.id) as strength_sets,
  (select count(*) from public.daily_wellness where user_id = p.id) as daily_wellness,
  (select count(*) from public.training_zones where user_id = p.id) as training_zones,
  (select count(*) from public.integration_connections where user_id = p.id) as integrations
from public.profiles p
order by p.created_at asc;

commit;
