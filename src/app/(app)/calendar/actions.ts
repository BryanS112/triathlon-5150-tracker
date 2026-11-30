"use server";

import { revalidatePath } from "next/cache";
import { sql } from "@/lib/db";
import { getAuthenticatedUser } from "@/lib/session";
import {
  DEFAULT_5150_PHASES,
  DISCIPLINE_LIST,
  SESSION_STATUS_LIST,
} from "@/lib/constants";
import { validatePlanJson, type ImportedSession } from "@/lib/plan-import";
import {
  isValidISODate,
  isValidTimeHHMM,
  isValidUuid,
  sanitizeServerError,
  validateOptionalNumber,
} from "@/lib/validation";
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

function isValidDiscipline(value: string): value is Discipline {
  return (DISCIPLINE_LIST as string[]).includes(value);
}

function isValidStatus(value: string): value is SessionStatus {
  return (SESSION_STATUS_LIST as string[]).includes(value);
}

function validateSessionInput(
  input: PlannedSessionInput
): { valid: true; normalized: PlannedSessionInput } | { valid: false; error: string } {
  const title = (input.title ?? "").trim();
  if (!title) {
    return { valid: false, error: "El título de la sesión es obligatorio." };
  }
  if (title.length > 140) {
    return {
      valid: false,
      error: "El título no puede superar los 140 caracteres.",
    };
  }

  if (!isValidISODate(input.scheduled_date)) {
    return {
      valid: false,
      error: "La fecha seleccionada no es una fecha de calendario válida.",
    };
  }

  const trimmedTime = input.scheduled_time?.trim() || null;
  if (trimmedTime && !isValidTimeHHMM(trimmedTime)) {
    return {
      valid: false,
      error: "El formato de hora no es válido (00:00 a 23:59).",
    };
  }

  if (!isValidDiscipline(input.discipline)) {
    return { valid: false, error: "La disciplina seleccionada no es válida." };
  }

  if (!isValidStatus(input.status)) {
    return { valid: false, error: "El estado seleccionado no es válido." };
  }

  const durCheck = validateOptionalNumber(
    input.target_duration_min,
    "La duración objetivo (min)",
    { min: 0, max: 1440, integer: true }
  );
  if (!durCheck.ok) return { valid: false, error: durCheck.error };

  const distCheck = validateOptionalNumber(
    input.target_distance_km,
    "La distancia objetivo (km)",
    { min: 0, max: 1000, decimals: 2 }
  );
  if (!distCheck.ok) return { valid: false, error: distCheck.error };

  const rpeCheck = validateOptionalNumber(
    input.target_rpe,
    "El RPE objetivo",
    { min: 1, max: 10, integer: true }
  );
  if (!rpeCheck.ok) return { valid: false, error: rpeCheck.error };

  const notes = input.notes?.trim() || null;
  if (notes && notes.length > 2000) {
    return {
      valid: false,
      error: "Las notas no pueden superar los 2000 caracteres.",
    };
  }

  return {
    valid: true,
    normalized: {
      scheduled_date: input.scheduled_date,
      scheduled_time: trimmedTime,
      discipline: input.discipline,
      title,
      target_duration_min: durCheck.value,
      target_distance_km: distCheck.value,
      target_rpe: rpeCheck.value,
      status: input.status,
      notes,
    },
  };
}

async function resolvePhaseIdForDate(
  userId: string,
  scheduledDate: string
): Promise<string | null> {
  const rows = await sql<{ id: string }[]>`
    select id
    from public.training_phases
    where user_id = ${userId}
      and start_date <= ${scheduledDate}
      and end_date >= ${scheduledDate}
    order by phase_order asc
    limit 1
  `;
  return rows[0]?.id ?? null;
}

export async function seedDefaultPhases(): Promise<
  ActionResult<TrainingPhase[]>
> {
  const user = await getAuthenticatedUser();
  if (!user) {
    return { ok: false, error: "Debes iniciar sesión para realizar esta acción." };
  }

  try {
    const existing = await sql<TrainingPhase[]>`
      select *
      from public.training_phases
      where user_id = ${user.id}
      order by phase_order asc
    `;

    if (existing.length > 0) {
      return { ok: true, data: existing };
    }

    const insertedPhases: TrainingPhase[] = [];
    for (const phase of DEFAULT_5150_PHASES) {
      const rows = await sql<TrainingPhase[]>`
        insert into public.training_phases (
          user_id,
          name,
          start_date,
          end_date,
          objective,
          phase_order
        )
        values (
          ${user.id},
          ${phase.name},
          ${phase.start_date},
          ${phase.end_date},
          ${phase.objective},
          ${phase.phase_order}
        )
        returning *
      `;
      if (rows[0]) {
        insertedPhases.push(rows[0]);
        await sql`
          update public.planned_sessions
          set phase_id = ${rows[0].id}
          where user_id = ${user.id}
            and phase_id is null
            and scheduled_date >= ${phase.start_date}
            and scheduled_date <= ${phase.end_date}
        `;
      }
    }

    revalidatePath("/calendar");
    revalidatePath("/report");
    revalidatePath("/");

    return { ok: true, data: insertedPhases };
  } catch (err) {
    return {
      ok: false,
      error: sanitizeServerError(
        "calendar/seedPhases",
        err,
        "No fue posible cargar las etapas del 5150 en PostgreSQL local."
      ),
    };
  }
}

export async function createPlannedSession(
  data: PlannedSessionInput
): Promise<ActionResult<PlannedSession>> {
  const user = await getAuthenticatedUser();
  if (!user) {
    return { ok: false, error: "Debes iniciar sesión para crear una sesión." };
  }

  const validation = validateSessionInput(data);
  if (!validation.valid) {
    return { ok: false, error: validation.error };
  }

  const { normalized } = validation;

  try {
    await sql`
      insert into public.profiles (id)
      values (${user.id})
      on conflict (id) do nothing
    `;

    const phaseId = await resolvePhaseIdForDate(
      user.id,
      normalized.scheduled_date
    );

    const rows = await sql<PlannedSession[]>`
      insert into public.planned_sessions (
        user_id,
        phase_id,
        scheduled_date,
        scheduled_time,
        discipline,
        title,
        target_duration_min,
        target_distance_km,
        target_rpe,
        status,
        notes
      )
      values (
        ${user.id},
        ${phaseId},
        ${normalized.scheduled_date},
        ${normalized.scheduled_time},
        ${normalized.discipline},
        ${normalized.title},
        ${normalized.target_duration_min},
        ${normalized.target_distance_km},
        ${normalized.target_rpe},
        ${normalized.status},
        ${normalized.notes}
      )
      returning *
    `;

    const created = rows[0];
    if (!created) {
      return {
        ok: false,
        error: "No fue posible guardar la sesión planificada.",
      };
    }

    revalidatePath("/calendar");
    revalidatePath("/report");
    revalidatePath("/");

    return { ok: true, data: created };
  } catch (err) {
    return {
      ok: false,
      error: sanitizeServerError(
        "calendar/createSession",
        err,
        "No fue posible guardar la sesión planificada en PostgreSQL local."
      ),
    };
  }
}

export async function updatePlannedSession(
  id: string,
  data: PlannedSessionInput
): Promise<ActionResult<PlannedSession>> {
  const user = await getAuthenticatedUser();
  if (!user) {
    return { ok: false, error: "Debes iniciar sesión para editar esta sesión." };
  }

  if (!isValidUuid(id)) {
    return { ok: false, error: "Identificador de sesión inválido." };
  }

  const validation = validateSessionInput(data);
  if (!validation.valid) {
    return { ok: false, error: validation.error };
  }

  const { normalized } = validation;

  try {
    const phaseId = await resolvePhaseIdForDate(
      user.id,
      normalized.scheduled_date
    );

    const rows = await sql<PlannedSession[]>`
      update public.planned_sessions
      set
        phase_id = ${phaseId},
        scheduled_date = ${normalized.scheduled_date},
        scheduled_time = ${normalized.scheduled_time},
        discipline = ${normalized.discipline},
        title = ${normalized.title},
        target_duration_min = ${normalized.target_duration_min},
        target_distance_km = ${normalized.target_distance_km},
        target_rpe = ${normalized.target_rpe},
        status = ${normalized.status},
        notes = ${normalized.notes},
        updated_at = now()
      where id = ${id} and user_id = ${user.id}
      returning *
    `;

    const updated = rows[0];
    if (!updated) {
      return {
        ok: false,
        error: "No se encontró la sesión planificada para actualizar.",
      };
    }

    revalidatePath("/calendar");
    revalidatePath("/report");
    revalidatePath("/");

    return { ok: true, data: updated };
  } catch (err) {
    return {
      ok: false,
      error: sanitizeServerError(
        "calendar/updateSession",
        err,
        "No fue posible actualizar la sesión planificada."
      ),
    };
  }
}

export async function updateSessionStatus(
  id: string,
  status: SessionStatus
): Promise<ActionResult<PlannedSession>> {
  const user = await getAuthenticatedUser();
  if (!user) {
    return {
      ok: false,
      error: "Debes iniciar sesión para actualizar el estado.",
    };
  }

  if (!isValidUuid(id) || !isValidStatus(status)) {
    return { ok: false, error: "Datos de estado inválidos." };
  }

  try {
    const rows = await sql<PlannedSession[]>`
      update public.planned_sessions
      set
        status = ${status},
        updated_at = now()
      where id = ${id} and user_id = ${user.id}
      returning *
    `;

    const updated = rows[0];
    if (!updated) {
      return {
        ok: false,
        error: "No se encontró la sesión para actualizar el estado.",
      };
    }

    revalidatePath("/calendar");
    revalidatePath("/report");
    revalidatePath("/");

    return { ok: true, data: updated };
  } catch (err) {
    return {
      ok: false,
      error: sanitizeServerError(
        "calendar/updateStatus",
        err,
        "No fue posible actualizar el estado de la sesión."
      ),
    };
  }
}

export async function deletePlannedSession(
  id: string
): Promise<ActionResult<{ id: string }>> {
  const user = await getAuthenticatedUser();
  if (!user) {
    return {
      ok: false,
      error: "Debes iniciar sesión para eliminar esta sesión.",
    };
  }

  if (!isValidUuid(id)) {
    return { ok: false, error: "Identificador de sesión inválido." };
  }

  try {
    const rows = await sql<{ id: string }[]>`
      delete from public.planned_sessions
      where id = ${id} and user_id = ${user.id}
      returning id
    `;

    if (rows.length === 0) {
      return {
        ok: false,
        error: "No se encontró la sesión planificada o no pertenece a tu cuenta.",
      };
    }

    revalidatePath("/calendar");
    revalidatePath("/report");
    revalidatePath("/");

    return { ok: true, data: { id } };
  } catch (err) {
    return {
      ok: false,
      error: sanitizeServerError(
        "calendar/deleteSession",
        err,
        "No fue posible eliminar la sesión planificada."
      ),
    };
  }
}

export async function importPlannedSessionsBatch(
  sessions: ImportedSession[]
): Promise<ActionResult<PlannedSession[]>> {
  const user = await getAuthenticatedUser();
  if (!user) {
    return { ok: false, error: "Debes iniciar sesión para importar sesiones." };
  }

  const validation = validatePlanJson({ sessions });
  if (!validation.ok) {
    return { ok: false, error: validation.errors[0] };
  }

  try {
    await sql`
      insert into public.profiles (id)
      values (${user.id})
      on conflict (id) do nothing
    `;

    const phases = await sql<
      Pick<TrainingPhase, "id" | "start_date" | "end_date" | "phase_order">[]
    >`
      select id, start_date, end_date, phase_order
      from public.training_phases
      where user_id = ${user.id}
      order by phase_order asc
    `;

    const phaseFor = (date: string): string | null =>
      phases.find((p) => p.start_date <= date && p.end_date >= date)?.id ??
      null;

    const inserted: PlannedSession[] = [];
    for (const s of validation.sessions) {
      const rows = await sql<PlannedSession[]>`
        insert into public.planned_sessions (
          user_id,
          phase_id,
          scheduled_date,
          scheduled_time,
          discipline,
          title,
          target_duration_min,
          target_distance_km,
          target_rpe,
          status,
          notes
        )
        values (
          ${user.id},
          ${phaseFor(s.scheduled_date)},
          ${s.scheduled_date},
          ${s.scheduled_time},
          ${s.discipline},
          ${s.title},
          ${s.target_duration_min},
          ${s.target_distance_km},
          ${s.target_rpe},
          'planned',
          ${s.notes}
        )
        returning *
      `;
      if (rows[0]) inserted.push(rows[0]);
    }

    revalidatePath("/calendar");
    revalidatePath("/report");
    revalidatePath("/");
    return { ok: true, data: inserted };
  } catch (err) {
    return {
      ok: false,
      error: sanitizeServerError(
        "calendar/importBatch",
        err,
        "No fue posible importar las sesiones en PostgreSQL local."
      ),
    };
  }
}

