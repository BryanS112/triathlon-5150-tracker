"use server";

import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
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

const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const ZONE_KEYS: ZoneKey[] = ["Z1", "Z2", "Z3", "Z4", "Z5"];
const RPE_RANGE_REGEX = /^(10|[1-9])(\s*[-–]\s*(10|[1-9]))?$/;

async function ensureMinimumProfile(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  const { error } = await supabase
    .from("profiles")
    .upsert({ id: userId }, { onConflict: "id", ignoreDuplicates: true });

  if (!error) return { ok: true };

  const admin = createAdminClient();
  if (admin) {
    const { error: adminErr } = await admin
      .from("profiles")
      .upsert({ id: userId }, { onConflict: "id", ignoreDuplicates: true });
    if (!adminErr) return { ok: true };
  }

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

async function getAuthenticatedContext() {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (error || !user) return null;

  const profileCheck = await ensureMinimumProfile(supabase, user.id);

  return {
    supabase,
    user,
    profileError: profileCheck.ok ? null : profileCheck.error,
  };
}

function revalidateAll() {
  revalidatePath("/zones");
  revalidatePath("/");
  revalidatePath("/report");
}

function optionalNumber(
  v: number | null | undefined,
  label: string,
  min: number,
  max: number,
  integer = false
): { ok: true; value: number | null } | { ok: false; error: string } {
  if (v === null || v === undefined) return { ok: true, value: null };
  const n = Number(v);
  if (Number.isNaN(n) || n < min || n > max || (integer && !Number.isInteger(n))) {
    return { ok: false, error: `${label} debe estar entre ${min} y ${max}.` };
  }
  return { ok: true, value: n };
}

export async function updateAthleteProfile(
  data: AthleteProfileInput
): Promise<ActionResult> {
  const ctx = await getAuthenticatedContext();
  if (!ctx) return { ok: false, error: "Debes iniciar sesión para continuar." };

  const name = data.full_name?.trim() || null;
  if (name && name.length > 120) {
    return { ok: false, error: "El nombre no puede superar los 120 caracteres." };
  }
  const raceName = data.target_race_name.trim();
  if (!raceName) return { ok: false, error: "La carrera objetivo es obligatoria." };
  if (raceName.length > 120) {
    return { ok: false, error: "La carrera objetivo es demasiado larga." };
  }
  if (!ISO_DATE_REGEX.test(data.target_race_date)) {
    return { ok: false, error: "La fecha objetivo no es válida." };
  }

  const height = optionalNumber(data.height_cm, "La estatura (cm)", 100, 250);
  if (!height.ok) return height;
  const weight = optionalNumber(data.weight_kg, "El peso (kg)", 30, 250);
  if (!weight.ok) return weight;

  const roundedHeight =
    height.value === null ? null : Math.round(height.value * 10) / 10;
  const roundedWeight =
    weight.value === null ? null : Math.round(weight.value * 100) / 100;

  const fullPayload = {
    id: ctx.user.id,
    full_name: name,
    target_race_name: raceName,
    target_race_date: data.target_race_date,
    height_cm: roundedHeight,
    weight_kg: roundedWeight,
    weight_is_confirmed: Boolean(data.weight_is_confirmed),
  };

  let { error } = await ctx.supabase
    .from("profiles")
    .upsert(fullPayload, { onConflict: "id" });

  // Si RLS permite UPDATE pero no INSERT sobre una fila existente en profiles
  if (error) {
    const updateRes = await ctx.supabase
      .from("profiles")
      .update({
        full_name: name,
        target_race_name: raceName,
        target_race_date: data.target_race_date,
        height_cm: roundedHeight,
        weight_kg: roundedWeight,
        weight_is_confirmed: Boolean(data.weight_is_confirmed),
      })
      .eq("id", ctx.user.id)
      .select("id")
      .maybeSingle();

    if (!updateRes.error && updateRes.data?.id) {
      error = null;
    }
  }

  // Fallback si la migración 003 (height_cm / weight_is_confirmed) aún no está aplicada
  if (
    error &&
    (error.message.includes("height_cm") ||
      error.message.includes("weight_is_confirmed"))
  ) {
    const retry = await ctx.supabase.from("profiles").upsert(
      {
        id: ctx.user.id,
        full_name: name,
        target_race_name: raceName,
        target_race_date: data.target_race_date,
        weight_kg: roundedWeight,
      },
      { onConflict: "id" }
    );
    error = retry.error;
  }

  if (error) {
    return {
      ok: false,
      error: error.message,
    };
  }
  revalidateAll();
  return { ok: true, data: undefined };
}

export async function upsertTrainingZones(
  discipline: "run" | "bike" | "swim",
  data: TrainingZonesInput
): Promise<ActionResult> {
  const ctx = await getAuthenticatedContext();
  if (!ctx) return { ok: false, error: "Debes iniciar sesión para continuar." };

  if (!["run", "bike", "swim"].includes(discipline)) {
    return { ok: false, error: "La disciplina no es válida." };
  }

  const test = data.calibration_test?.trim() || null;
  if (test && test.length > 160) {
    return { ok: false, error: "El nombre de la prueba es demasiado largo." };
  }
  const date = data.calibration_date?.trim() || null;
  if (date && !ISO_DATE_REGEX.test(date)) {
    return { ok: false, error: "La fecha de la prueba no es válida." };
  }

  const hrMax = optionalNumber(data.hr_max, "La FC máxima", 100, 230, true);
  if (!hrMax.ok) return hrMax;
  const hrRest = optionalNumber(data.hr_rest, "La FC en reposo", 30, 120, true);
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
    if (z.zone !== ZONE_KEYS[i]) {
      return { ok: false, error: "Las zonas deben estar en orden Z1 a Z5." };
    }
    const rpe = z.rpe_range.trim();
    if (rpe && !RPE_RANGE_REGEX.test(rpe)) {
      return {
        ok: false,
        error: `${z.zone}: el rango de RPE debe ser 1–10 (ej. 3-4).`,
      };
    }
    const clean = (v: string, max: number) => v.trim().slice(0, max);
    zones.push({
      zone: z.zone,
      name: clean(z.name, 60),
      metric_range: clean(z.metric_range, 40),
      hr_range: clean(z.hr_range, 40),
      rpe_range: rpe,
      purpose: clean(z.purpose, 200),
    });
  }

  const { error } = await ctx.supabase.from("training_zones").upsert(
    {
      user_id: ctx.user.id,
      discipline,
      calibration_test: test,
      calibration_date: date,
      hr_max: hrMax.value,
      hr_rest: hrRest.value,
      zones,
      notes: data.notes?.trim() || null,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id,discipline" }
  );

  if (error) {
    return {
      ok: false,
      error: `No se pudieron guardar las zonas: ${error.message}`,
    };
  }
  revalidateAll();
  return { ok: true, data: undefined };
}
