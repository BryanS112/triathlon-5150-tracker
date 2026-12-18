import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { getAuthenticatedUser } from "@/lib/session";
import {
  summarizeBackup,
  validateBackupPayload,
  type TriathlonBackupV1,
} from "@/lib/backup-schema";
import {
  isSupabaseConfigured,
  shouldUseSupabaseRest,
  supabaseRestSelect,
  supabaseRestUpsert,
} from "@/lib/supabase";
import { sanitizeServerError } from "@/lib/validation";
import type {
  CompletedActivity,
  DailyWellness,
  GymExercise,
  PlannedSession,
  Profile,
  StrengthSet,
  TrainingPhase,
  TrainingZone,
} from "@/types/database";

const FALLBACK_ATHLETE_EMAIL = "brayan.sandoval@local.5150";

async function exportFromPostgres(userId: string): Promise<TriathlonBackupV1> {

  const [
    profiles,
    phases,
    sessions,
    activities,
    wellness,
    zones,
    exercises,
    sets,
  ] = await Promise.all([
    sql<Profile[]>`select * from public.profiles where id = ${userId} limit 1`,
    sql<TrainingPhase[]>`
      select * from public.training_phases
      where user_id = ${userId}
      order by phase_order asc
    `,
    sql<PlannedSession[]>`
      select * from public.planned_sessions
      where user_id = ${userId}
      order by scheduled_date asc, scheduled_time asc nulls last
    `,
    sql<CompletedActivity[]>`
      select * from public.completed_activities
      where user_id = ${userId}
      order by activity_date desc, created_at desc
    `,
    sql<DailyWellness[]>`
      select * from public.daily_wellness
      where user_id = ${userId}
      order by log_date desc
    `,
    sql<TrainingZone[]>`
      select * from public.training_zones
      where user_id = ${userId}
      order by discipline asc
    `,
    sql<GymExercise[]>`
      select * from public.gym_exercises
      where user_id = ${userId} or user_id is null
      order by created_at asc
    `,
    sql<StrengthSet[]>`
      select * from public.strength_sets
      where user_id = ${userId}
      order by created_at asc
    `,
  ]);

  return {
    version: 1,
    app: "triathlon-5150-tracker",
    exportedAt: new Date().toISOString(),
    athlete: profiles[0] ?? null,
    training_phases: phases,
    planned_sessions: sessions,
    completed_activities: activities,
    daily_wellness: wellness,
    training_zones: zones,
    gym_exercises: exercises,
    strength_sets: sets,
  };
}

async function exportFromSupabase(
  userId: string
): Promise<TriathlonBackupV1 | null> {
  if (!isSupabaseConfigured()) return null;

  const serverOpts = { useServiceRole: true } as const;
  const [
    profilesRes,
    phasesRes,
    sessionsRes,
    activitiesRes,
    wellnessRes,
    zonesRes,
    exercisesRes,
    setsRes,
  ] = await Promise.all([
    supabaseRestSelect<Profile>(
      "profiles",
      `select=*&id=eq.${userId}&limit=1`,
      serverOpts
    ),
    supabaseRestSelect<TrainingPhase>(
      "training_phases",
      `select=*&user_id=eq.${userId}&order=phase_order.asc`,
      serverOpts
    ),
    supabaseRestSelect<PlannedSession>(
      "planned_sessions",
      `select=*&user_id=eq.${userId}&order=scheduled_date.asc`,
      serverOpts
    ),
    supabaseRestSelect<CompletedActivity>(
      "completed_activities",
      `select=*&user_id=eq.${userId}&order=activity_date.desc`,
      serverOpts
    ),
    supabaseRestSelect<DailyWellness>(
      "daily_wellness",
      `select=*&user_id=eq.${userId}&order=log_date.desc`,
      serverOpts
    ),
    supabaseRestSelect<TrainingZone>(
      "training_zones",
      `select=*&user_id=eq.${userId}`,
      serverOpts
    ),
    supabaseRestSelect<GymExercise>(
      "gym_exercises",
      `select=*&or=(user_id.eq.${userId},user_id.is.null)`,
      serverOpts
    ),
    supabaseRestSelect<StrengthSet>(
      "strength_sets",
      `select=*&user_id=eq.${userId}`,
      serverOpts
    ),
  ]);

  if (!profilesRes.ok && !sessionsRes.ok && !activitiesRes.ok) {
    return null;
  }

  return {
    version: 1,
    app: "triathlon-5150-tracker",
    exportedAt: new Date().toISOString(),
    athlete: profilesRes.ok ? profilesRes.data[0] ?? null : null,
    training_phases: phasesRes.ok ? phasesRes.data : [],
    planned_sessions: sessionsRes.ok ? sessionsRes.data : [],
    completed_activities: activitiesRes.ok ? activitiesRes.data : [],
    daily_wellness: wellnessRes.ok ? wellnessRes.data : [],
    training_zones: zonesRes.ok ? zonesRes.data : [],
    gym_exercises: exercisesRes.ok ? exercisesRes.data : [],
    strength_sets: setsRes.ok ? setsRes.data : [],
  };
}

async function restoreToPostgres(
  userId: string,
  backup: TriathlonBackupV1
): Promise<{ userId: string }> {

  await sql.begin(async (tx) => {
    const q = tx as unknown as typeof sql;

    if (backup.athlete) {
      await q`
        update public.profiles
        set
          full_name = coalesce(${backup.athlete.full_name ?? null}, full_name),
          target_race_name = coalesce(${backup.athlete.target_race_name ?? null}, target_race_name),
          target_race_date = coalesce(${backup.athlete.target_race_date ?? null}, target_race_date),
          weight_kg = coalesce(${backup.athlete.weight_kg ?? null}, weight_kg),
          height_cm = coalesce(${backup.athlete.height_cm ?? null}, height_cm)
        where id = ${userId}
      `;
    }

    for (const p of backup.training_phases) {
      await q`
        insert into public.training_phases (id, user_id, name, start_date, end_date, objective, phase_order)
        values (${p.id}, ${userId}, ${p.name}, ${p.start_date}, ${p.end_date}, ${p.objective ?? null}, ${p.phase_order})
        on conflict (id) do update set
          name = excluded.name,
          start_date = excluded.start_date,
          end_date = excluded.end_date,
          objective = excluded.objective,
          phase_order = excluded.phase_order
        where public.training_phases.user_id = ${userId}
      `;
    }

    for (const s of backup.planned_sessions) {
      await q`
        insert into public.planned_sessions (
          id, user_id, phase_id, scheduled_date, scheduled_time, discipline,
          title, target_duration_min, target_distance_km, target_rpe, notes, status, notion_page_id
        )
        values (
          ${s.id}, ${userId}, ${s.phase_id ?? null}, ${s.scheduled_date}, ${s.scheduled_time ?? null}, ${s.discipline},
          ${s.title}, ${s.target_duration_min ?? null}, ${s.target_distance_km ?? null}, ${s.target_rpe ?? null},
          ${s.notes ?? null}, ${s.status ?? "planned"}, ${s.notion_page_id ?? null}
        )
        on conflict (id) do update set
          phase_id = excluded.phase_id,
          scheduled_date = excluded.scheduled_date,
          scheduled_time = excluded.scheduled_time,
          discipline = excluded.discipline,
          title = excluded.title,
          target_duration_min = excluded.target_duration_min,
          target_distance_km = excluded.target_distance_km,
          target_rpe = excluded.target_rpe,
          notes = excluded.notes,
          status = excluded.status,
          updated_at = now()
        where public.planned_sessions.user_id = ${userId}
      `;
    }

    for (const z of backup.training_zones) {
      await q`
        insert into public.training_zones (
          id, user_id, discipline, calibration_test, calibration_date, hr_max, hr_rest, zones, notes
        )
        values (
          ${z.id}, ${userId}, ${z.discipline}, ${z.calibration_test ?? null}, ${z.calibration_date ?? null},
          ${z.hr_max ?? null}, ${z.hr_rest ?? null}, ${JSON.stringify(z.zones ?? [])}::jsonb, ${z.notes ?? null}
        )
        on conflict (user_id, discipline) do update set
          calibration_test = excluded.calibration_test,
          calibration_date = excluded.calibration_date,
          hr_max = excluded.hr_max,
          hr_rest = excluded.hr_rest,
          zones = excluded.zones,
          notes = excluded.notes,
          updated_at = now()
      `;
    }

    for (const a of backup.completed_activities) {
      await q`
        insert into public.completed_activities (
          id, user_id, planned_session_id, parent_brick_id, activity_date, discipline, source,
          external_id, title, duration_min, duration_sec, distance_km, elevation_gain_m,
          avg_pace_sec_km, avg_speed_kmh, avg_cadence, avg_hr, max_hr, calories_kcal,
          resistance_level, bike_type, swim_environment, rpe, notes
        )
        values (
          ${a.id}, ${userId}, ${a.planned_session_id ?? null}, ${a.parent_brick_id ?? null},
          ${a.activity_date}, ${a.discipline}, ${a.source ?? "manual"}, ${a.external_id ?? null},
          ${a.title}, ${a.duration_min}, ${a.duration_sec ?? null}, ${a.distance_km ?? null},
          ${a.elevation_gain_m ?? null}, ${a.avg_pace_sec_km ?? null}, ${a.avg_speed_kmh ?? null},
          ${a.avg_cadence ?? null}, ${a.avg_hr ?? null}, ${a.max_hr ?? null}, ${a.calories_kcal ?? null},
          ${a.resistance_level ?? null}, ${a.bike_type ?? null}, ${a.swim_environment ?? null},
          ${a.rpe ?? null}, ${a.notes ?? null}
        )
        on conflict (id) do update set
          activity_date = excluded.activity_date,
          discipline = excluded.discipline,
          title = excluded.title,
          duration_min = excluded.duration_min,
          duration_sec = excluded.duration_sec,
          distance_km = excluded.distance_km,
          avg_pace_sec_km = excluded.avg_pace_sec_km,
          avg_speed_kmh = excluded.avg_speed_kmh,
          avg_cadence = excluded.avg_cadence,
          avg_hr = excluded.avg_hr,
          max_hr = excluded.max_hr,
          calories_kcal = excluded.calories_kcal,
          resistance_level = excluded.resistance_level,
          bike_type = excluded.bike_type,
          swim_environment = excluded.swim_environment,
          rpe = excluded.rpe,
          notes = excluded.notes
        where public.completed_activities.user_id = ${userId}
      `;
    }

    for (const ex of backup.gym_exercises) {
      await q`
        insert into public.gym_exercises (id, user_id, name, muscle_group, equipment, is_unilateral)
        values (${ex.id}, ${userId}, ${ex.name}, ${ex.muscle_group}, ${ex.equipment ?? null}, ${Boolean(ex.is_unilateral)})
        on conflict (id) do update set
          name = excluded.name,
          muscle_group = excluded.muscle_group,
          equipment = excluded.equipment,
          is_unilateral = excluded.is_unilateral
        where public.gym_exercises.user_id = ${userId}
      `;
    }

    for (const st of backup.strength_sets) {
      await q`
        insert into public.strength_sets (id, user_id, activity_id, exercise_id, set_number, reps, weight_kg, rir, rest_sec, duration_sec)
        values (
          ${st.id}, ${userId}, ${st.activity_id}, ${st.exercise_id}, ${st.set_number},
          ${st.reps ?? null}, ${st.weight_kg ?? null}, ${st.rir ?? null}, ${st.rest_sec ?? null}, ${st.duration_sec ?? null}
        )
        on conflict (id) do update set
          reps = excluded.reps,
          weight_kg = excluded.weight_kg,
          rir = excluded.rir,
          rest_sec = excluded.rest_sec,
          duration_sec = excluded.duration_sec
        where public.strength_sets.user_id = ${userId}
      `;
    }

    for (const w of backup.daily_wellness) {
      await q`
        insert into public.daily_wellness (
          id, user_id, log_date, sleep_hours, sleep_quality, fatigue, soreness,
          ankle_status, resting_hr, weight_kg, notes
        )
        values (
          ${w.id}, ${userId}, ${w.log_date}, ${w.sleep_hours ?? null}, ${w.sleep_quality ?? null},
          ${w.fatigue ?? null}, ${w.soreness ?? null}, ${w.ankle_status ?? "green"},
          ${w.resting_hr ?? null}, ${w.weight_kg ?? null}, ${w.notes ?? null}
        )
        on conflict (user_id, log_date) do update set
          sleep_hours = excluded.sleep_hours,
          sleep_quality = excluded.sleep_quality,
          fatigue = excluded.fatigue,
          soreness = excluded.soreness,
          ankle_status = excluded.ankle_status,
          resting_hr = excluded.resting_hr,
          weight_kg = excluded.weight_kg,
          notes = excluded.notes
      `;
    }
  });

  return { userId };
}

async function syncBackupToSupabase(
  backup: TriathlonBackupV1,
  targetUserId: string
): Promise<{ ok: boolean; error?: string }> {
  if (!isSupabaseConfigured()) {
    return { ok: false, error: "Supabase no configurado." };
  }

  // En Supabase el esquema puede usar auth.users en lugar de public.users:
  // intentamos public.users y solo ignoramos si la tabla no existe (404 / PGRST205).
  const serverOpts = { useServiceRole: true } as const;

  const userRes = await supabaseRestUpsert(
    "users",
    [
      {
        id: targetUserId,
        email: FALLBACK_ATHLETE_EMAIL,
        password_hash: "single-athlete-local",
      },
    ],
    "id",
    serverOpts
  );
  if (!userRes.ok && !userRes.error.includes("(404)")) {
    return { ok: false, error: userRes.error };
  }

  const profileRow = {
    id: targetUserId,
    full_name: backup.athlete?.full_name || "Brayan Sandoval",
    target_race_name: backup.athlete?.target_race_name || "5150 Cartagena",
    target_race_date: backup.athlete?.target_race_date || "2027-09-05",
    weight_kg: backup.athlete?.weight_kg ?? 68,
    height_cm: backup.athlete?.height_cm ?? 170,
    weight_is_confirmed: backup.athlete?.weight_is_confirmed ?? false,
  };
  const profRes = await supabaseRestUpsert("profiles", [profileRow], "id", serverOpts);
  if (!profRes.ok) return { ok: false, error: profRes.error };

  const steps: Array<() => Promise<{ ok: boolean; error?: string }>> = [
    () =>
      supabaseRestUpsert(
        "training_phases",
        backup.training_phases.map((p) => ({ ...p, user_id: targetUserId })),
        "id",
        serverOpts
      ),
    () =>
      supabaseRestUpsert(
        "planned_sessions",
        backup.planned_sessions.map((s) => ({ ...s, user_id: targetUserId })),
        "id",
        serverOpts
      ),
    () =>
      supabaseRestUpsert(
        "training_zones",
        backup.training_zones.map((z) => ({ ...z, user_id: targetUserId })),
        "user_id,discipline",
        serverOpts
      ),
    () =>
      supabaseRestUpsert(
        "completed_activities",
        backup.completed_activities.map((a) => {
          const { session_load: _omit, ...rest } = a;
          void _omit;
          return { ...rest, user_id: targetUserId };
        }),
        "id",
        serverOpts
      ),
    () =>
      supabaseRestUpsert(
        "gym_exercises",
        backup.gym_exercises
          .filter((g) => Boolean(g.user_id))
          .map((g) => ({
            ...g,
            user_id: targetUserId,
          })),
        "id",
        serverOpts
      ),
    () =>
      supabaseRestUpsert(
        "strength_sets",
        backup.strength_sets.map((st) => ({ ...st, user_id: targetUserId })),
        "id",
        serverOpts
      ),
    () =>
      supabaseRestUpsert(
        "daily_wellness",
        backup.daily_wellness.map((w) => ({ ...w, user_id: targetUserId })),
        "user_id,log_date",
        serverOpts
      ),
  ];

  for (const step of steps) {
    const res = await step();
    if (!res.ok) return { ok: false, error: res.error };
  }

  return { ok: true };
}

export async function GET() {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "No autorizado." }, { status: 401 });
  }

  if (shouldUseSupabaseRest()) {
    const supaBackup = await exportFromSupabase(user.id);
    if (supaBackup) {
      return NextResponse.json(supaBackup, {
        headers: { "Cache-Control": "no-store, private" },
      });
    }
  }

  try {
    const backup = await exportFromPostgres(user.id);
    return NextResponse.json(backup, {
      headers: { "Cache-Control": "no-store, private" },
    });
  } catch (pgErr) {
    const supaBackup = await exportFromSupabase(user.id);
    if (supaBackup) {
      return NextResponse.json(supaBackup, {
        headers: { "Cache-Control": "no-store, private" },
      });
    }
    return NextResponse.json(
      {
        error: sanitizeServerError(
          "backup/GET",
          pgErr,
          "No fue posible exportar el respaldo."
        ),
      },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json(
      { ok: false, error: "No autorizado." },
      { status: 401 }
    );
  }

  try {
    const raw = (await req.json()) as Record<string, unknown>;

    // Modo 1: Sincronizar datos actuales hacia Supabase sin importar archivo nuevo
    if (raw?.action === "sync-supabase") {
      const current = await exportFromPostgres(user.id);
      const supaRes = await syncBackupToSupabase(current, user.id);
      if (!supaRes.ok) {
        return NextResponse.json(
          { ok: false, error: supaRes.error },
          { status: 400 }
        );
      }
      return NextResponse.json({
        ok: true,
        summary: summarizeBackup(current),
        supabaseSynced: true,
      });
    }

    // Modo 2: Importar respaldo JSON y sincronizar estrictamente bajo user.id de sesión
    const candidate = "backup" in raw ? raw.backup : raw;
    const validated = validateBackupPayload(candidate);
    if (!validated.ok) {
      return NextResponse.json(
        { ok: false, error: validated.error },
        { status: 400 }
      );
    }

    const userId = user.id;
    let postgresRestored = false;

    if (!shouldUseSupabaseRest()) {
      try {
        await restoreToPostgres(userId, validated.data);
        postgresRestored = true;
      } catch (pgErr) {
        if (!isSupabaseConfigured()) {
          return NextResponse.json(
            {
              ok: false,
              error: sanitizeServerError(
                "backup/POST/pg",
                pgErr,
                "Error al restaurar en PostgreSQL."
              ),
            },
            { status: 500 }
          );
        }
      }
    }

    let supabaseSynced = false;
    let supabaseWarning: string | null = null;
    if (isSupabaseConfigured()) {
      const supaRes = await syncBackupToSupabase(validated.data, userId);
      supabaseSynced = supaRes.ok;
      if (!supaRes.ok) supabaseWarning = supaRes.error ?? null;
    }

    if (!postgresRestored && !supabaseSynced) {
      return NextResponse.json(
        {
          ok: false,
          error:
            supabaseWarning ||
            "No fue posible restaurar el respaldo ni en PostgreSQL ni en Supabase.",
        },
        { status: 500 }
      );
    }

    return NextResponse.json({
      ok: true,
      summary: validated.summary,
      postgresRestored,
      supabaseSynced,
      supabaseWarning,
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: sanitizeServerError(
          "backup/POST",
          err,
          "Error inesperado procesando el respaldo JSON."
        ),
      },
      { status: 500 }
    );
  }
}
