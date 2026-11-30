"use server";

import { revalidatePath } from "next/cache";
import { sql } from "@/lib/db";
import { getAuthenticatedUser } from "@/lib/session";
import {
  isValidISODate,
  isValidUuid,
  sanitizeServerError,
  validateOptionalNumber,
} from "@/lib/validation";
import type { AnkleStatus, DailyWellness } from "@/types/database";

export type ActionResult<T = undefined> =
  | { ok: true; data: T }
  | { ok: false; error: string };

export interface WellnessInput {
  log_date: string;
  sleep_hours: number | null;
  sleep_quality: number | null;
  fatigue: number | null;
  soreness: number | null;
  ankle_status: AnkleStatus;
  resting_hr: number | null;
  weight_kg: number | null;
  notes: string | null;
}

const ANKLE_VALUES: AnkleStatus[] = ["green", "yellow", "red"];

export async function upsertDailyWellness(
  data: WellnessInput
): Promise<ActionResult<DailyWellness>> {
  const user = await getAuthenticatedUser();
  if (!user) {
    return { ok: false, error: "Debes iniciar sesión para guardar tu check-in." };
  }

  if (!isValidISODate(data.log_date)) {
    return { ok: false, error: "La fecha seleccionada no es una fecha válida." };
  }
  if (!ANKLE_VALUES.includes(data.ankle_status)) {
    return { ok: false, error: "El estado del semáforo de tobillos no es válido." };
  }

  const sleepHours = validateOptionalNumber(
    data.sleep_hours,
    "Las horas de sueño",
    { min: 0, max: 24, decimals: 2 }
  );
  if (!sleepHours.ok) return sleepHours;

  const quality = validateOptionalNumber(
    data.sleep_quality,
    "La calidad de sueño",
    { min: 1, max: 5, integer: true }
  );
  if (!quality.ok) return quality;

  const fatigue = validateOptionalNumber(data.fatigue, "La fatiga", {
    min: 1,
    max: 10,
    integer: true,
  });
  if (!fatigue.ok) return fatigue;

  const soreness = validateOptionalNumber(
    data.soreness,
    "El dolor muscular",
    { min: 1, max: 10, integer: true }
  );
  if (!soreness.ok) return soreness;

  const restingHr = validateOptionalNumber(
    data.resting_hr,
    "La FC en reposo",
    { min: 25, max: 220, integer: true }
  );
  if (!restingHr.ok) return restingHr;

  const weight = validateOptionalNumber(
    data.weight_kg,
    "El peso corporal (kg)",
    { min: 25, max: 300, decimals: 2 }
  );
  if (!weight.ok) return weight;

  const notes = data.notes?.trim() || null;
  if (notes && notes.length > 2000) {
    return {
      ok: false,
      error: "Las notas no pueden superar los 2000 caracteres.",
    };
  }

  try {
    const rows = await sql<DailyWellness[]>`
      insert into public.daily_wellness (
        user_id,
        log_date,
        sleep_hours,
        sleep_quality,
        fatigue,
        soreness,
        ankle_status,
        resting_hr,
        weight_kg,
        notes
      )
      values (
        ${user.id},
        ${data.log_date},
        ${sleepHours.value},
        ${quality.value},
        ${fatigue.value},
        ${soreness.value},
        ${data.ankle_status},
        ${restingHr.value},
        ${weight.value},
        ${notes}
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
      returning *
    `;

    const saved = rows[0];
    if (!saved) {
      return {
        ok: false,
        error: "No fue posible guardar el check-in de bienestar.",
      };
    }

    revalidatePath("/wellness");
    revalidatePath("/report");
    revalidatePath("/");

    return { ok: true, data: saved };
  } catch (err) {
    return {
      ok: false,
      error: sanitizeServerError(
        "wellness/upsert",
        err,
        "No fue posible guardar el check-in de bienestar en PostgreSQL local."
      ),
    };
  }
}

export async function deleteWellnessLog(
  id: string
): Promise<ActionResult<{ id: string }>> {
  const user = await getAuthenticatedUser();
  if (!user) {
    return { ok: false, error: "Debes iniciar sesión para eliminar registros." };
  }
  if (!isValidUuid(id)) {
    return { ok: false, error: "Identificador de registro inválido." };
  }

  try {
    const rows = await sql<{ id: string }[]>`
      delete from public.daily_wellness
      where id = ${id} and user_id = ${user.id}
      returning id
    `;

    if (rows.length === 0) {
      return {
        ok: false,
        error: "No se encontró el registro o no tienes permisos para eliminarlo.",
      };
    }

    revalidatePath("/wellness");
    revalidatePath("/report");
    revalidatePath("/");

    return { ok: true, data: { id } };
  } catch (err) {
    return {
      ok: false,
      error: sanitizeServerError(
        "wellness/delete",
        err,
        "No fue posible eliminar el registro de bienestar."
      ),
    };
  }
}

