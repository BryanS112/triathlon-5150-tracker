"use server";

import { revalidatePath } from "next/cache";
import { sql } from "@/lib/db";
import { getAuthenticatedUser } from "@/lib/session";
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

const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const ANKLE_VALUES: AnkleStatus[] = ["green", "yellow", "red"];

function intInRange(
  value: number | null,
  min: number,
  max: number,
  label: string
): { ok: true; value: number | null } | { ok: false; error: string } {
  if (value === null || value === undefined) return { ok: true, value: null };
  const n = Math.round(Number(value));
  if (Number.isNaN(n) || n < min || n > max) {
    return { ok: false, error: `${label} debe estar entre ${min} y ${max}.` };
  }
  return { ok: true, value: n };
}

export async function upsertDailyWellness(
  data: WellnessInput
): Promise<ActionResult<DailyWellness>> {
  const user = await getAuthenticatedUser();
  if (!user) {
    return { ok: false, error: "Debes iniciar sesión para guardar tu check-in." };
  }

  if (!ISO_DATE_REGEX.test(data.log_date)) {
    return { ok: false, error: "La fecha seleccionada no es válida." };
  }
  if (!ANKLE_VALUES.includes(data.ankle_status)) {
    return { ok: false, error: "El estado del semáforo de tobillos no es válido." };
  }

  let sleepHours: number | null = null;
  if (data.sleep_hours !== null && data.sleep_hours !== undefined) {
    const n = Number(data.sleep_hours);
    if (Number.isNaN(n) || n < 0 || n > 24) {
      return { ok: false, error: "Las horas de sueño deben estar entre 0 y 24." };
    }
    sleepHours = Math.round(n * 100) / 100;
  }

  const quality = intInRange(data.sleep_quality, 1, 5, "La calidad de sueño");
  if (!quality.ok) return quality;
  const fatigue = intInRange(data.fatigue, 1, 10, "La fatiga");
  if (!fatigue.ok) return fatigue;
  const soreness = intInRange(data.soreness, 1, 10, "El dolor muscular");
  if (!soreness.ok) return soreness;
  const restingHr = intInRange(data.resting_hr, 20, 250, "La FC en reposo");
  if (!restingHr.ok) return restingHr;

  let weight: number | null = null;
  if (data.weight_kg !== null && data.weight_kg !== undefined) {
    const n = Number(data.weight_kg);
    if (Number.isNaN(n) || n <= 0 || n > 400) {
      return { ok: false, error: "El peso corporal no es válido." };
    }
    weight = Math.round(n * 100) / 100;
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
        ${sleepHours},
        ${quality.value},
        ${fatigue.value},
        ${soreness.value},
        ${data.ankle_status},
        ${restingHr.value},
        ${weight},
        ${data.notes?.trim() || null}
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
    revalidatePath("/");

    return { ok: true, data: saved };
  } catch (err) {
    const msg =
      err instanceof Error ? err.message : "Error desconocido en PostgreSQL.";
    return {
      ok: false,
      error: `No fue posible guardar el check-in de bienestar: ${msg}`,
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
  if (!id) {
    return { ok: false, error: "Identificador de registro inválido." };
  }

  try {
    await sql`
      delete from public.daily_wellness
      where id = ${id} and user_id = ${user.id}
    `;

    revalidatePath("/wellness");
    revalidatePath("/");

    return { ok: true, data: { id } };
  } catch (err) {
    const msg =
      err instanceof Error ? err.message : "Error desconocido en PostgreSQL.";
    return {
      ok: false,
      error: `No fue posible eliminar el registro: ${msg}`,
    };
  }
}
