"use server";

import { revalidatePath } from "next/cache";
import { sql } from "@/lib/db";
import { getAuthenticatedUser } from "@/lib/session";
import {
  isValidISODate,
  sanitizeServerError,
  validateOptionalNumber,
} from "@/lib/validation";
import type { ZoneEntry, ZoneKey } from "@/types/database";

export type ActionResult<T = undefined> =
  | { ok: true; data: T }
  | { ok: false; error: string };

export interface AthleteProfileInput {
  full_name: string | null;
  target_race_name: string;
  target_race_date: string;
  height_cm: number | null;
  weight_kg: number | null;
  weight_is_confirmed: boolean;
}

export interface TrainingZonesInput {
  calibration_test: string | null;
  calibration_date: string | null;
  hr_max: number | null;
  hr_rest: number | null;
  notes: string | null;
  zones: ZoneEntry[];
}

const ZONE_KEYS: ZoneKey[] = ["Z1", "Z2", "Z3", "Z4", "Z5"];
const RPE_RANGE_REGEX = /^(10|[1-9])(\s*[-–]\s*(10|[1-9]))?$/;

function revalidateAll() {
  revalidatePath("/zones");
  revalidatePath("/endurance");
  revalidatePath("/");
  revalidatePath("/report");
}

export async function updateAthleteProfile(
  data: AthleteProfileInput
): Promise<ActionResult> {
  const user = await getAuthenticatedUser();
  if (!user) return { ok: false, error: "Debes iniciar sesión para continuar." };

  const name = data.full_name?.trim() || null;
  if (name && name.length > 120) {
    return { ok: false, error: "El nombre no puede superar los 120 caracteres." };
  }
  const raceName = (data.target_race_name ?? "").trim();
  if (!raceName) return { ok: false, error: "La carrera objetivo es obligatoria." };
  if (raceName.length > 120) {
    return { ok: false, error: "La carrera objetivo es demasiado larga." };
  }
  if (!isValidISODate(data.target_race_date)) {
    return { ok: false, error: "La fecha objetivo no es una fecha válida." };
  }

  const height = validateOptionalNumber(
    data.height_cm,
    "La estatura (cm)",
    { min: 100, max: 250, decimals: 1 }
  );
  if (!height.ok) return height;

  const weight = validateOptionalNumber(
    data.weight_kg,
    "El peso (kg)",
    { min: 30, max: 250, decimals: 2 }
  );
  if (!weight.ok) return weight;

  const confirmed = Boolean(data.weight_is_confirmed);

  try {
    await sql`
      insert into public.profiles (
        id,
        full_name,
        target_race_name,
        target_race_date,
        height_cm,
        weight_kg,
        weight_is_confirmed
      )
      values (
        ${user.id},
        ${name},
        ${raceName},
        ${data.target_race_date},
        ${height.value},
        ${weight.value},
        ${confirmed}
      )
      on conflict (id) do update set
        full_name = excluded.full_name,
        target_race_name = excluded.target_race_name,
        target_race_date = excluded.target_race_date,
        height_cm = excluded.height_cm,
        weight_kg = excluded.weight_kg,
        weight_is_confirmed = excluded.weight_is_confirmed
    `;

    revalidateAll();
    return { ok: true, data: undefined };
  } catch (err) {
    return {
      ok: false,
      error: sanitizeServerError(
        "zones/updateProfile",
        err,
        "No fue posible actualizar el perfil del atleta en PostgreSQL local."
      ),
    };
  }
}

export async function upsertTrainingZones(
  discipline: "run" | "bike" | "swim",
  data: TrainingZonesInput
): Promise<ActionResult> {
  const user = await getAuthenticatedUser();
  if (!user) return { ok: false, error: "Debes iniciar sesión para continuar." };

  if (!["run", "bike", "swim"].includes(discipline)) {
    return { ok: false, error: "La disciplina no es válida." };
  }

  const test = data.calibration_test?.trim() || null;
  if (test && test.length > 160) {
    return { ok: false, error: "El nombre de la prueba es demasiado largo." };
  }
  const date = data.calibration_date?.trim() || null;
  if (date && !isValidISODate(date)) {
    return { ok: false, error: "La fecha de la prueba no es una fecha válida." };
  }

  const hrMax = validateOptionalNumber(data.hr_max, "La FC máxima", {
    min: 100,
    max: 230,
    integer: true,
  });
  if (!hrMax.ok) return hrMax;

  const hrRest = validateOptionalNumber(data.hr_rest, "La FC en reposo", {
    min: 30,
    max: 120,
    integer: true,
  });
  if (!hrRest.ok) return hrRest;

  if (hrMax.value !== null && hrRest.value !== null && hrRest.value >= hrMax.value) {
    return { ok: false, error: "La FC en reposo debe ser menor que la FC máxima." };
  }

  if (!Array.isArray(data.zones) || data.zones.length !== 5) {
    return { ok: false, error: "Se requieren exactamente 5 zonas (Z1 a Z5)." };
  }

  const zones: ZoneEntry[] = [];
  for (let i = 0; i < 5; i++) {
    const z = data.zones[i];
    if (!z || z.zone !== ZONE_KEYS[i]) {
      return { ok: false, error: "Las zonas deben estar en orden Z1 a Z5." };
    }
    const rpe = (z.rpe_range ?? "").trim();
    if (rpe && !RPE_RANGE_REGEX.test(rpe)) {
      return {
        ok: false,
        error: `${z.zone}: el rango de RPE debe ser 1–10 (ej. 3-4).`,
      };
    }
    const clean = (v: string, max: number) => (v ?? "").trim().slice(0, max);
    zones.push({
      zone: z.zone,
      name: clean(z.name, 60),
      metric_range: clean(z.metric_range, 40),
      hr_range: clean(z.hr_range, 40),
      rpe_range: rpe,
      purpose: clean(z.purpose, 200),
    });
  }

  const notes = data.notes?.trim() || null;
  if (notes && notes.length > 2000) {
    return {
      ok: false,
      error: "Las notas no pueden superar los 2000 caracteres.",
    };
  }

  try {
    const zonesJson = JSON.stringify(zones);

    await sql`
      insert into public.training_zones (
        user_id,
        discipline,
        calibration_test,
        calibration_date,
        hr_max,
        hr_rest,
        zones,
        notes,
        updated_at
      )
      values (
        ${user.id},
        ${discipline},
        ${test},
        ${date},
        ${hrMax.value},
        ${hrRest.value},
        ${zonesJson}::jsonb,
        ${notes},
        now()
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

    revalidateAll();
    return { ok: true, data: undefined };
  } catch (err) {
    return {
      ok: false,
      error: sanitizeServerError(
        "zones/upsertZones",
        err,
        "No fue posible guardar las zonas de entrenamiento en PostgreSQL local."
      ),
    };
  }
}

