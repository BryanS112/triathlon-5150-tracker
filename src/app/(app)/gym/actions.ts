"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getUniqueTemplateExercises } from "@/lib/gym-templates";
import type { CompletedActivity, GymExercise, StrengthSet } from "@/types/database";

export type ActionResult<T = undefined> =
  | { ok: true; data: T }
  | { ok: false; error: string };

export interface GymSetPayload {
  exercise_name: string;
  muscle_group: string;
  equipment: string | null;
  is_unilateral: boolean;
  set_number: number;
  reps: number | null;
  weight_kg: number | null;
  rir: number | null;
  rest_sec: number | null;
  duration_sec: number | null;
}

export interface LogGymSessionPayload {
  activity_date: string; // YYYY-MM-DD
  title: string;
  duration_min: number;
  rpe: number | null;
  notes: string | null;
  planned_session_id: string | null;
  sets: GymSetPayload[];
}

export interface GymActivityWithSets extends CompletedActivity {
  sets: Array<
    StrengthSet & {
      exercise_name: string;
      muscle_group: string;
    }
  >;
}

const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

async function getAuthenticatedContext() {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) return null;

  await supabase
    .from("profiles")
    .upsert({ id: user.id }, { onConflict: "id", ignoreDuplicates: true });

  return { supabase, user };
}

/**
 * Inserta en gym_exercises los ejercicios de las 5 plantillas que aún no existan para el usuario.
 */
export async function ensureGymExercises(): Promise<
  ActionResult<GymExercise[]>
> {
  const ctx = await getAuthenticatedContext();
  if (!ctx) {
    return { ok: false, error: "Debes iniciar sesión para cargar los ejercicios." };
  }

  const { supabase, user } = ctx;

  const { data: existing, error: fetchError } = await supabase
    .from("gym_exercises")
    .select("*")
    .eq("user_id", user.id);

  if (fetchError) {
    return {
      ok: false,
      error: "No fue posible consultar tu catálogo de ejercicios.",
    };
  }

  const existingList = (existing as GymExercise[] | null) ?? [];
  const existingNames = new Set(
    existingList.map((ex) => ex.name.trim().toLowerCase())
  );

  const missing = getUniqueTemplateExercises().filter(
    (seed) => !existingNames.has(seed.name.trim().toLowerCase())
  );

  if (missing.length === 0) {
    return { ok: true, data: existingList };
  }

  const { data: inserted, error: insertError } = await supabase
    .from("gym_exercises")
    .insert(
      missing.map((seed) => ({
        user_id: user.id,
        name: seed.name,
        muscle_group: seed.muscle_group,
        equipment: seed.equipment,
        is_unilateral: seed.is_unilateral,
      }))
    )
    .select("*");

  if (insertError) {
    return {
      ok: false,
      error: "No fue posible inicializar el catálogo de ejercicios.",
    };
  }

  revalidatePath("/gym");

  return {
    ok: true,
    data: [...existingList, ...((inserted as GymExercise[] | null) ?? [])],
  };
}

/**
 * Guarda una sesión de gimnasio en completed_activities (sin enviar session_load)
 * y todas sus series en strength_sets.
 */
export async function logGymSession(
  payload: LogGymSessionPayload
): Promise<ActionResult<GymActivityWithSets>> {
  const ctx = await getAuthenticatedContext();
  if (!ctx) {
    return { ok: false, error: "Debes iniciar sesión para guardar el entrenamiento." };
  }

  const title = payload.title.trim();
  if (!title) {
    return { ok: false, error: "El título de la sesión es obligatorio." };
  }

  if (!ISO_DATE_REGEX.test(payload.activity_date)) {
    return { ok: false, error: "La fecha seleccionada no es válida." };
  }

  const durationMin = Math.round(Number(payload.duration_min));
  if (!Number.isInteger(durationMin) || durationMin <= 0) {
    return {
      ok: false,
      error: "La duración debe ser mayor a 0 minutos.",
    };
  }

  let rpe: number | null = null;
  if (payload.rpe !== null && payload.rpe !== undefined) {
    const parsed = Math.round(Number(payload.rpe));
    if (!Number.isInteger(parsed) || parsed < 1 || parsed > 10) {
      return { ok: false, error: "El RPE debe estar entre 1 y 10." };
    }
    rpe = parsed;
  }

  // Filtrar series con al menos reps, peso o duración registrados
  const validSets = payload.sets.filter(
    (s) =>
      (s.reps !== null && s.reps >= 0) ||
      (s.weight_kg !== null && s.weight_kg >= 0) ||
      (s.duration_sec !== null && s.duration_sec >= 0)
  );

  if (validSets.length === 0) {
    return {
      ok: false,
      error: "Registra al menos una serie (peso, repeticiones o segundos) antes de guardar.",
    };
  }

  const { supabase, user } = ctx;

  // Asegurar catálogo de ejercicios del usuario
  const exercisesResult = await ensureGymExercises();
  if (!exercisesResult.ok) {
    return { ok: false, error: exercisesResult.error };
  }

  const exerciseByName = new Map<string, GymExercise>();
  for (const ex of exercisesResult.data) {
    exerciseByName.set(ex.name.trim().toLowerCase(), ex);
  }

  // Si algún ejercicio del payload aún no estuviera en el mapa, lo creamos al vuelo
  const unknownExercises = new Map<string, GymSetPayload>();
  for (const s of validSets) {
    const key = s.exercise_name.trim().toLowerCase();
    if (!exerciseByName.has(key) && !unknownExercises.has(key)) {
      unknownExercises.set(key, s);
    }
  }

  if (unknownExercises.size > 0) {
    const { data: newlyCreated, error: extraErr } = await supabase
      .from("gym_exercises")
      .insert(
        Array.from(unknownExercises.values()).map((s) => ({
          user_id: user.id,
          name: s.exercise_name.trim(),
          muscle_group: s.muscle_group || "General",
          equipment: s.equipment,
          is_unilateral: s.is_unilateral,
        }))
      )
      .select("*");

    if (extraErr) {
      return {
        ok: false,
        error: "No fue posible registrar los ejercicios personalizados.",
      };
    }

    for (const ex of (newlyCreated as GymExercise[] | null) ?? []) {
      exerciseByName.set(ex.name.trim().toLowerCase(), ex);
    }
  }

  // 1. Insertar actividad en completed_activities (NUNCA enviar session_load)
  const { data: createdActivity, error: activityError } = await supabase
    .from("completed_activities")
    .insert({
      user_id: user.id,
      planned_session_id: payload.planned_session_id || null,
      activity_date: payload.activity_date,
      discipline: "gym",
      source: "manual",
      title,
      duration_min: durationMin,
      rpe,
      notes: payload.notes?.trim() || null,
    })
    .select("*")
    .single();

  if (activityError || !createdActivity) {
    return {
      ok: false,
      error: "No fue posible guardar la sesión de gimnasio.",
    };
  }

  // 2. Insertar series en strength_sets
  const setsToInsert = validSets
    .map((s) => {
      const exercise = exerciseByName.get(s.exercise_name.trim().toLowerCase());
      if (!exercise) return null;

      const safeRir =
        s.rir !== null && s.rir !== undefined
          ? Math.min(5, Math.max(0, Math.round(Number(s.rir))))
          : null;

      const safeWeight =
        s.weight_kg !== null && s.weight_kg !== undefined
          ? Math.max(0, Math.round(Number(s.weight_kg) * 100) / 100)
          : null;

      const safeReps =
        s.reps !== null && s.reps !== undefined
          ? Math.max(0, Math.round(Number(s.reps)))
          : null;

      const safeDuration =
        s.duration_sec !== null && s.duration_sec !== undefined
          ? Math.max(0, Math.round(Number(s.duration_sec)))
          : null;

      const safeRest =
        s.rest_sec !== null && s.rest_sec !== undefined
          ? Math.max(0, Math.round(Number(s.rest_sec)))
          : null;

      return {
        user_id: user.id,
        activity_id: createdActivity.id,
        exercise_id: exercise.id,
        set_number: Math.max(1, Math.round(s.set_number)),
        reps: safeReps,
        weight_kg: safeWeight,
        rir: safeRir,
        rest_sec: safeRest,
        duration_sec: safeDuration,
      };
    })
    .filter((row): row is NonNullable<typeof row> => row !== null);

  const { data: insertedSets, error: setsError } = await supabase
    .from("strength_sets")
    .insert(setsToInsert)
    .select("*")
    .order("set_number", { ascending: true });

  if (setsError) {
    // Rollback manual de la actividad si fallan las series
    await supabase
      .from("completed_activities")
      .delete()
      .eq("id", createdActivity.id)
      .eq("user_id", user.id);

    return {
      ok: false,
      error: "No fue posible guardar las series del entrenamiento.",
    };
  }

  // 3. Si está vinculada a una sesión planificada, marcarla como completada
  if (payload.planned_session_id) {
    await supabase
      .from("planned_sessions")
      .update({
        status: "completed",
        updated_at: new Date().toISOString(),
      })
      .eq("id", payload.planned_session_id)
      .eq("user_id", user.id);
  }

  const exerciseById = new Map<string, GymExercise>();
  for (const ex of exerciseByName.values()) {
    exerciseById.set(ex.id, ex);
  }

  const enrichedSets = ((insertedSets as StrengthSet[] | null) ?? []).map(
    (set) => {
      const ex = exerciseById.get(set.exercise_id);
      return {
        ...set,
        exercise_name: ex?.name ?? "Ejercicio",
        muscle_group: ex?.muscle_group ?? "General",
      };
    }
  );

  revalidatePath("/gym");
  revalidatePath("/calendar");
  revalidatePath("/");

  return {
    ok: true,
    data: {
      ...(createdActivity as CompletedActivity),
      sets: enrichedSets,
    },
  };
}

/**
 * Elimina un registro de gimnasio (los strength_sets se eliminan en cascada).
 */
export async function deleteActivity(
  id: string
): Promise<ActionResult<{ id: string }>> {
  const ctx = await getAuthenticatedContext();
  if (!ctx) {
    return { ok: false, error: "Debes iniciar sesión para eliminar registros." };
  }

  if (!id) {
    return { ok: false, error: "Identificador de actividad inválido." };
  }

  const { supabase, user } = ctx;

  const { error } = await supabase
    .from("completed_activities")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id);

  if (error) {
    return {
      ok: false,
      error: "No fue posible eliminar la sesión de gimnasio.",
    };
  }

  revalidatePath("/gym");
  revalidatePath("/calendar");
  revalidatePath("/");

  return { ok: true, data: { id } };
}
