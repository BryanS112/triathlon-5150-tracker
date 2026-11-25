"use server";

import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import {
  DEFAULT_5150_PHASES,
  DISCIPLINE_LIST,
  SESSION_STATUS_LIST,
} from "@/lib/constants";
import { validatePlanJson, type ImportedSession } from "@/lib/plan-import";
import type {
  Discipline,
  PlannedSession,
  PlannedSessionInput,
  SessionStatus,
  TrainingPhase,
} from "@/types/database";

export type ActionResult<T = undefined> =
  | { ok: true; data: T }
  | { ok: false; error: string };

const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const TIME_REGEX = /^\d{2}:\d{2}(:\d{2})?$/;

function isValidDiscipline(value: string): value is Discipline {
  return (DISCIPLINE_LIST as string[]).includes(value);
}

function isValidStatus(value: string): value is SessionStatus {
  return (SESSION_STATUS_LIST as string[]).includes(value);
}

function validateSessionInput(
  input: PlannedSessionInput
): { valid: true; normalized: PlannedSessionInput } | { valid: false; error: string } {
  const title = input.title.trim();
  if (!title) {
    return { valid: false, error: "El título de la sesión es obligatorio." };
  }
  if (title.length > 140) {
    return {
      valid: false,
      error: "El título no puede superar los 140 caracteres.",
    };
  }

  if (!ISO_DATE_REGEX.test(input.scheduled_date)) {
    return { valid: false, error: "La fecha seleccionada no es válida." };
  }

  const trimmedTime = input.scheduled_time?.trim() || null;
  if (trimmedTime && !TIME_REGEX.test(trimmedTime)) {
    return { valid: false, error: "El formato de hora no es válido (HH:MM)." };
  }

  if (!isValidDiscipline(input.discipline)) {
    return { valid: false, error: "La disciplina seleccionada no es válida." };
  }

  if (!isValidStatus(input.status)) {
    return { valid: false, error: "El estado seleccionado no es válido." };
  }

  let targetDuration: number | null = null;
  if (
    input.target_duration_min !== null &&
    input.target_duration_min !== undefined
  ) {
    const num = Number(input.target_duration_min);
    if (!Number.isInteger(num) || num < 0) {
      return {
        valid: false,
        error: "La duración objetivo debe ser un número entero mayor o igual a 0.",
      };
    }
    targetDuration = num;
  }

  let targetDistance: number | null = null;
  if (
    input.target_distance_km !== null &&
    input.target_distance_km !== undefined
  ) {
    const num = Number(input.target_distance_km);
    if (Number.isNaN(num) || num < 0 || num > 9999.99) {
      return {
        valid: false,
        error: "La distancia objetivo debe ser un número válido mayor o igual a 0.",
      };
    }
    targetDistance = Math.round(num * 100) / 100;
  }

  let targetRpe: number | null = null;
  if (input.target_rpe !== null && input.target_rpe !== undefined) {
    const num = Number(input.target_rpe);
    if (!Number.isInteger(num) || num < 1 || num > 10) {
      return {
        valid: false,
        error: "El RPE objetivo debe estar entre 1 y 10.",
      };
    }
    targetRpe = num;
  }

  return {
    valid: true,
    normalized: {
      scheduled_date: input.scheduled_date,
      scheduled_time: trimmedTime,
      discipline: input.discipline,
      title,
      target_duration_min: targetDuration,
      target_distance_km: targetDistance,
      target_rpe: targetRpe,
      status: input.status,
      notes: input.notes?.trim() || null,
    },
  };
}

/**
 * Garantiza que exista la fila mínima del usuario en public.profiles
 * para no violar claves foráneas hacia profiles(id).
 */
async function ensureMinimumProfile(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  const { error } = await supabase.from("profiles").upsert(
    {
      id: userId,
    },
    { onConflict: "id", ignoreDuplicates: true }
  );

  if (!error) return { ok: true };

  const admin = createAdminClient();
  if (admin) {
    const { error: adminErr } = await admin.from("profiles").upsert(
      {
        id: userId,
      },
      { onConflict: "id", ignoreDuplicates: true }
    );
    if (!adminErr) return { ok: true };
  }

  // Verificamos si el perfil ya existe a pesar del error (p. ej. políticas RLS solo de lectura/update)
  const { data: existing } = await supabase
    .from("profiles")
    .select("id")
    .eq("id", userId)
    .maybeSingle();

  if (existing) return { ok: true };

  return {
    ok: false,
    error: error.message,
  };
}

/**
 * Obtiene el usuario autenticado y garantiza que exista su fila en public.profiles
 * (necesario por las claves foráneas hacia profiles(id)).
 */
async function getAuthenticatedContext() {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return null;
  }

  const profileCheck = await ensureMinimumProfile(supabase, user.id);

  return {
    supabase,
    user,
    profileError: profileCheck.ok ? null : profileCheck.error,
  };
}

/**
 * Busca la etapa de entrenamiento que contiene la fecha indicada.
 */
async function resolvePhaseIdForDate(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  scheduledDate: string
): Promise<string | null> {
  const { data } = await supabase
    .from("training_phases")
    .select("id")
    .eq("user_id", userId)
    .lte("start_date", scheduledDate)
    .gte("end_date", scheduledDate)
    .order("phase_order", { ascending: true })
    .limit(1)
    .maybeSingle();

  return data?.id ?? null;
}

/**
 * Si el usuario no tiene registros en training_phases, inserta las 6 etapas hacia el 5150 Cartagena.
 */
export async function seedDefaultPhases(): Promise<
  ActionResult<TrainingPhase[]>
> {
  const ctx = await getAuthenticatedContext();
  if (!ctx) {
    return { ok: false, error: "Debes iniciar sesión para realizar esta acción." };
  }
  if (ctx.profileError) {
    return { ok: false, error: ctx.profileError };
  }

  const { supabase, user } = ctx;

  const { data: existing, error: fetchError } = await supabase
    .from("training_phases")
    .select("*")
    .eq("user_id", user.id)
    .order("phase_order", { ascending: true });

  if (fetchError) {
    return {
      ok: false,
      error: `No fue posible consultar las etapas de entrenamiento: ${fetchError.message}`,
    };
  }

  if (existing && existing.length > 0) {
    return { ok: true, data: existing as TrainingPhase[] };
  }

  const rowsToInsert = DEFAULT_5150_PHASES.map((phase) => ({
    user_id: user.id,
    name: phase.name,
    start_date: phase.start_date,
    end_date: phase.end_date,
    objective: phase.objective,
    phase_order: phase.phase_order,
  }));

  const { data: inserted, error: insertError } = await supabase
    .from("training_phases")
    .insert(rowsToInsert)
    .select("*")
    .order("phase_order", { ascending: true });

  if (insertError || !inserted) {
    return {
      ok: false,
      error: `No fue posible cargar las etapas del 5150: ${
        insertError?.message ?? "Sin respuesta de la base de datos."
      }`,
    };
  }

  // Re-vincular sesiones existentes sin etapa si caen dentro de alguna etapa recién creada
  const insertedPhases = insertedPhasesCast(inserted);
  for (const phase of insertedPhases) {
    await supabase
      .from("planned_sessions")
      .update({ phase_id: phase.id })
      .eq("user_id", user.id)
      .is("phase_id", null)
      .gte("scheduled_date", phase.start_date)
      .lte("scheduled_date", phase.end_date);
  }

  revalidatePath("/calendar");
  revalidatePath("/");

  return { ok: true, data: insertedPhases };
}

function insertedPhasesCast(rows: unknown[]): TrainingPhase[] {
  return rows as TrainingPhase[];
}

/**
 * Crea una sesión planificada y asigna automáticamente phase_id si la fecha cae dentro de una etapa.
 */
export async function createPlannedSession(
  data: PlannedSessionInput
): Promise<ActionResult<PlannedSession>> {
  const ctx = await getAuthenticatedContext();
  if (!ctx) {
    return { ok: false, error: "Debes iniciar sesión para crear una sesión." };
  }
  if (ctx.profileError) {
    return { ok: false, error: ctx.profileError };
  }

  const validation = validateSessionInput(data);
  if (!validation.valid) {
    return { ok: false, error: validation.error };
  }

  const { supabase, user } = ctx;
  const { normalized } = validation;

  // Garantiza el registro mínimo en profiles antes de insertar en planned_sessions
  const profileCheck = await ensureMinimumProfile(supabase, user.id);
  if (!profileCheck.ok) {
    return { ok: false, error: profileCheck.error };
  }

  const phaseId = await resolvePhaseIdForDate(
    supabase,
    user.id,
    normalized.scheduled_date
  );

  const { data: created, error } = await supabase
    .from("planned_sessions")
    .insert({
      user_id: user.id,
      phase_id: phaseId,
      scheduled_date: normalized.scheduled_date,
      scheduled_time: normalized.scheduled_time,
      discipline: normalized.discipline,
      title: normalized.title,
      target_duration_min: normalized.target_duration_min,
      target_distance_km: normalized.target_distance_km,
      target_rpe: normalized.target_rpe,
      status: normalized.status,
      notes: normalized.notes,
    })
    .select("*")
    .single();

  if (error || !created) {
    return {
      ok: false,
      error: `No fue posible guardar la sesión planificada: ${
        error?.message ?? "Sin respuesta de la base de datos."
      }`,
    };
  }

  revalidatePath("/calendar");
  revalidatePath("/");

  return { ok: true, data: created as PlannedSession };
}

/**
 * Actualiza una sesión planificada (incluyendo reprogramación de fecha/hora y recálculo de etapa).
 */
export async function updatePlannedSession(
  id: string,
  data: PlannedSessionInput
): Promise<ActionResult<PlannedSession>> {
  const ctx = await getAuthenticatedContext();
  if (!ctx) {
    return { ok: false, error: "Debes iniciar sesión para editar esta sesión." };
  }
  if (ctx.profileError) {
    return { ok: false, error: ctx.profileError };
  }

  if (!id) {
    return { ok: false, error: "Identificador de sesión inválido." };
  }

  const validation = validateSessionInput(data);
  if (!validation.valid) {
    return { ok: false, error: validation.error };
  }

  const { supabase, user } = ctx;
  const { normalized } = validation;

  const phaseId = await resolvePhaseIdForDate(
    supabase,
    user.id,
    normalized.scheduled_date
  );

  const { data: updated, error } = await supabase
    .from("planned_sessions")
    .update({
      phase_id: phaseId,
      scheduled_date: normalized.scheduled_date,
      scheduled_time: normalized.scheduled_time,
      discipline: normalized.discipline,
      title: normalized.title,
      target_duration_min: normalized.target_duration_min,
      target_distance_km: normalized.target_distance_km,
      target_rpe: normalized.target_rpe,
      status: normalized.status,
      notes: normalized.notes,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .eq("user_id", user.id)
    .select("*")
    .single();

  if (error || !updated) {
    return {
      ok: false,
      error: `No fue posible actualizar la sesión planificada: ${
        error?.message ?? "Sin respuesta de la base de datos."
      }`,
    };
  }

  revalidatePath("/calendar");
  revalidatePath("/");

  return { ok: true, data: updated as PlannedSession };
}

/**
 * Cambio rápido de estado de una sesión con un clic.
 */
export async function updateSessionStatus(
  id: string,
  status: SessionStatus
): Promise<ActionResult<PlannedSession>> {
  const ctx = await getAuthenticatedContext();
  if (!ctx) {
    return {
      ok: false,
      error: "Debes iniciar sesión para actualizar el estado.",
    };
  }

  if (!id || !isValidStatus(status)) {
    return { ok: false, error: "Datos de estado inválidos." };
  }

  const { supabase, user } = ctx;

  const { data: updated, error } = await supabase
    .from("planned_sessions")
    .update({
      status,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .eq("user_id", user.id)
    .select("*")
    .single();

  if (error || !updated) {
    return {
      ok: false,
      error: `No fue posible actualizar el estado de la sesión: ${
        error?.message ?? "Sin respuesta de la base de datos."
      }`,
    };
  }

  revalidatePath("/calendar");
  revalidatePath("/");

  return { ok: true, data: updated as PlannedSession };
}

/**
 * Elimina una sesión planificada del usuario autenticado.
 */
export async function deletePlannedSession(
  id: string
): Promise<ActionResult<{ id: string }>> {
  const ctx = await getAuthenticatedContext();
  if (!ctx) {
    return {
      ok: false,
      error: "Debes iniciar sesión para eliminar esta sesión.",
    };
  }

  if (!id) {
    return { ok: false, error: "Identificador de sesión inválido." };
  }

  const { supabase, user } = ctx;

  const { error } = await supabase
    .from("planned_sessions")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id);

  if (error) {
    return {
      ok: false,
      error: `No fue posible eliminar la sesión planificada: ${error.message}`,
    };
  }

  revalidatePath("/calendar");
  revalidatePath("/");

  return { ok: true, data: { id } };
}

/**
 * Inserta únicamente las sesiones confirmadas por el usuario tras la revisión del JSON.
 * Revalida estrictamente en servidor y asigna phase_id por fecha.
 */
export async function importPlannedSessionsBatch(
  sessions: ImportedSession[]
): Promise<ActionResult<PlannedSession[]>> {
  const ctx = await getAuthenticatedContext();
  if (!ctx) {
    return { ok: false, error: "Debes iniciar sesión para importar sesiones." };
  }
  if (ctx.profileError) {
    return { ok: false, error: ctx.profileError };
  }

  const validation = validatePlanJson({ sessions });
  if (!validation.ok) {
    return { ok: false, error: validation.errors[0] };
  }

  const { supabase, user } = ctx;

  const profileCheck = await ensureMinimumProfile(supabase, user.id);
  if (!profileCheck.ok) {
    return { ok: false, error: profileCheck.error };
  }

  const { data: phases } = await supabase
    .from("training_phases")
    .select("id, start_date, end_date, phase_order")
    .eq("user_id", user.id)
    .order("phase_order", { ascending: true });

  const phaseFor = (date: string): string | null =>
    (phases ?? []).find((p) => p.start_date <= date && p.end_date >= date)?.id ??
    null;

  const rows = validation.sessions.map((s) => ({
    user_id: user.id,
    phase_id: phaseFor(s.scheduled_date),
    scheduled_date: s.scheduled_date,
    scheduled_time: s.scheduled_time,
    discipline: s.discipline,
    title: s.title,
    target_duration_min: s.target_duration_min,
    target_distance_km: s.target_distance_km,
    target_rpe: s.target_rpe,
    status: "planned" as SessionStatus,
    notes: s.notes,
  }));

  const { data, error } = await supabase
    .from("planned_sessions")
    .insert(rows)
    .select("*");

  if (error || !data) {
    return {
      ok: false,
      error: `No fue posible importar las sesiones: ${
        error?.message ?? "Sin respuesta de la base de datos."
      }`,
    };
  }

  revalidatePath("/calendar");
  revalidatePath("/");
  return { ok: true, data: data as PlannedSession[] };
}
