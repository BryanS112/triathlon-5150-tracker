"use server";

import { revalidatePath } from "next/cache";
import { sql } from "@/lib/db";
import { getAuthenticatedUser } from "@/lib/session";
import type {
  BikeType,
  CompletedActivity,
  SwimEnvironment,
} from "@/types/database";

export type ActionResult<T = undefined> =
  | { ok: true; data: T }
  | { ok: false; error: string };

export type EnduranceDiscipline = "run" | "bike" | "swim" | "brick" | "gym";

export interface BrickSegmentInput {
  discipline: "run" | "bike" | "swim";
  title: string;
  duration_min: number;
  distance_km: number | null;
  bike_type?: BikeType | null;
  swim_environment?: SwimEnvironment | null;
}

export interface LogEndurancePayload {
  activity_date: string; // YYYY-MM-DD
  discipline: EnduranceDiscipline;
  title: string;
  duration_min: number;
  duration_sec?: number | null;
  distance_km: number | null;
  elevation_gain_m: number | null;
  avg_speed_kmh?: number | null;
  avg_cadence: number | null;
  avg_hr: number | null;
  max_hr: number | null;
  calories_kcal?: number | null;
  resistance_level?: string | null;
  bike_type: BikeType | null;
  swim_environment: SwimEnvironment | null;
  rpe: number | null;
  notes: string | null;
  planned_session_id: string | null;
  brick_segments?: BrickSegmentInput[];
}

export interface EnduranceActivityWithSegments extends CompletedActivity {
  segments: CompletedActivity[];
}

const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const VALID_DISCIPLINES: EnduranceDiscipline[] = [
  "run",
  "bike",
  "swim",
  "brick",
  "gym",
];
const VALID_BIKE_TYPES: BikeType[] = ["mtb", "stationary", "road"];
const VALID_SWIM_ENVS: SwimEnvironment[] = ["pool", "open_water"];

let evolutionColumnsEnsured = false;

async function ensureEvolutionProColumns(): Promise<void> {
  if (evolutionColumnsEnsured) return;
  await sql`
    alter table public.completed_activities
      add column if not exists duration_sec integer check (duration_sec between 0 and 59),
      add column if not exists avg_speed_kmh numeric(5,2),
      add column if not exists calories_kcal integer check (calories_kcal >= 0),
      add column if not exists resistance_level text
  `;
  evolutionColumnsEnsured = true;
}

function computePaceSecPerKm(
  durationMin: number,
  distanceKm: number | null
): number | null {
  if (!distanceKm || distanceKm <= 0 || durationMin <= 0) return null;
  return Math.round((durationMin * 60) / distanceKm);
}

function computeSpeedKmh(
  durationMin: number,
  distanceKm: number | null
): number | null {
  if (!distanceKm || distanceKm <= 0 || durationMin <= 0) return null;
  return Math.round((distanceKm / (durationMin / 60)) * 100) / 100;
}

function toOptionalPositiveInt(val: number | null | undefined): number | null {
  if (val === null || val === undefined) return null;
  const n = Math.round(Number(val));
  if (Number.isNaN(n) || n < 0) return null;
  return n;
}

function toOptionalDistanceKm(val: number | null | undefined): number | null {
  if (val === null || val === undefined) return null;
  const n = Number(val);
  if (Number.isNaN(n) || n < 0) return null;
  return Math.round(n * 100) / 100;
}

export async function logEnduranceActivity(
  payload: LogEndurancePayload
): Promise<ActionResult<EnduranceActivityWithSegments>> {
  const user = await getAuthenticatedUser();
  if (!user) {
    return { ok: false, error: "Debes iniciar sesión para registrar actividades." };
  }

  if (!VALID_DISCIPLINES.includes(payload.discipline)) {
    return { ok: false, error: "La disciplina seleccionada no es válida." };
  }

  if (!ISO_DATE_REGEX.test(payload.activity_date)) {
    return { ok: false, error: "La fecha seleccionada no es válida." };
  }

  const title = payload.title.trim();
  if (!title) {
    return { ok: false, error: "El título de la actividad es obligatorio." };
  }

  const durationMin = Math.round(Number(payload.duration_min));
  if (!Number.isInteger(durationMin) || durationMin <= 0) {
    return {
      ok: false,
      error: "La duración debe ser mayor a 0 minutos.",
    };
  }

  let durationSec: number | null = null;
  if (payload.duration_sec !== null && payload.duration_sec !== undefined) {
    const parsedSec = Math.round(Number(payload.duration_sec));
    if (Number.isNaN(parsedSec) || parsedSec < 0 || parsedSec > 59) {
      return {
        ok: false,
        error: "Los segundos adicionales deben estar entre 0 y 59.",
      };
    }
    durationSec = parsedSec;
  }

  let rpe: number | null = null;
  if (payload.rpe !== null && payload.rpe !== undefined) {
    const parsed = Math.round(Number(payload.rpe));
    if (!Number.isInteger(parsed) || parsed < 1 || parsed > 10) {
      return { ok: false, error: "El RPE debe estar entre 1 y 10." };
    }
    rpe = parsed;
  }

  const distanceKm = toOptionalDistanceKm(payload.distance_km);
  const elevationGainM = toOptionalPositiveInt(payload.elevation_gain_m);
  const avgCadence = toOptionalPositiveInt(payload.avg_cadence);
  const avgHr = toOptionalPositiveInt(payload.avg_hr);
  const maxHr = toOptionalPositiveInt(payload.max_hr);
  const caloriesKcal = toOptionalPositiveInt(payload.calories_kcal);
  const resistanceLevel = payload.resistance_level?.trim()
    ? payload.resistance_level.trim().slice(0, 120)
    : null;

  const bikeType =
    payload.discipline === "bike" &&
    payload.bike_type &&
    VALID_BIKE_TYPES.includes(payload.bike_type)
      ? payload.bike_type
      : null;

  const swimEnvironment =
    payload.discipline === "swim" &&
    payload.swim_environment &&
    VALID_SWIM_ENVS.includes(payload.swim_environment)
      ? payload.swim_environment
      : null;

  const effectiveMinutesForRate =
    durationMin + (durationSec !== null ? durationSec / 60 : 0);

  const avgPaceSecKm =
    payload.discipline === "run" || payload.discipline === "swim"
      ? computePaceSecPerKm(effectiveMinutesForRate, distanceKm)
      : null;

  const manualSpeedKmh =
    payload.avg_speed_kmh !== null &&
    payload.avg_speed_kmh !== undefined &&
    !Number.isNaN(Number(payload.avg_speed_kmh)) &&
    Number(payload.avg_speed_kmh) > 0
      ? Math.round(Number(payload.avg_speed_kmh) * 100) / 100
      : null;

  const avgSpeedKmh =
    payload.discipline === "bike"
      ? manualSpeedKmh ?? computeSpeedKmh(effectiveMinutesForRate, distanceKm)
      : null;

  try {
    await ensureEvolutionProColumns();

    const parentRows = await sql<CompletedActivity[]>`
      insert into public.completed_activities (
        user_id,
        planned_session_id,
        activity_date,
        discipline,
        source,
        title,
        duration_min,
        duration_sec,
        distance_km,
        elevation_gain_m,
        avg_pace_sec_km,
        avg_speed_kmh,
        avg_cadence,
        avg_hr,
        max_hr,
        calories_kcal,
        resistance_level,
        bike_type,
        swim_environment,
        rpe,
        notes
      )
      values (
        ${user.id},
        ${payload.planned_session_id || null},
        ${payload.activity_date},
        ${payload.discipline},
        'manual',
        ${title},
        ${durationMin},
        ${durationSec},
        ${distanceKm},
        ${elevationGainM},
        ${avgPaceSecKm},
        ${avgSpeedKmh},
        ${avgCadence},
        ${avgHr},
        ${maxHr},
        ${caloriesKcal},
        ${resistanceLevel},
        ${bikeType},
        ${swimEnvironment},
        ${rpe},
        ${payload.notes?.trim() || null}
      )
      returning *
    `;

    const createdParent = parentRows[0];
    if (!createdParent) {
      return {
        ok: false,
        error: "No fue posible guardar la actividad de resistencia.",
      };
    }

    const createdSegments: CompletedActivity[] = [];
    if (
      payload.discipline === "brick" &&
      payload.brick_segments &&
      payload.brick_segments.length > 0
    ) {
      const validSegments = payload.brick_segments.filter(
        (seg) =>
          (seg.discipline === "run" ||
            seg.discipline === "bike" ||
            seg.discipline === "swim") &&
          Math.round(Number(seg.duration_min)) > 0
      );

      for (let idx = 0; idx < validSegments.length; idx++) {
        const seg = validSegments[idx];
        const segDur = Math.round(Number(seg.duration_min));
        const segDist = toOptionalDistanceKm(seg.distance_km);
        const segPace =
          seg.discipline === "run" || seg.discipline === "swim"
            ? computePaceSecPerKm(segDur, segDist)
            : null;
        const segSpeed =
          seg.discipline === "bike" ? computeSpeedKmh(segDur, segDist) : null;
        const segBike =
          seg.discipline === "bike" &&
          seg.bike_type &&
          VALID_BIKE_TYPES.includes(seg.bike_type)
            ? seg.bike_type
            : null;
        const segSwim =
          seg.discipline === "swim" &&
          seg.swim_environment &&
          VALID_SWIM_ENVS.includes(seg.swim_environment)
            ? seg.swim_environment
            : null;

        const segRows = await sql<CompletedActivity[]>`
          insert into public.completed_activities (
            user_id,
            parent_brick_id,
            activity_date,
            discipline,
            source,
            title,
            duration_min,
            distance_km,
            avg_pace_sec_km,
            avg_speed_kmh,
            bike_type,
            swim_environment,
            rpe
          )
          values (
            ${user.id},
            ${createdParent.id},
            ${payload.activity_date},
            ${seg.discipline},
            'manual',
            ${seg.title.trim() || `Bloque ${idx + 1}`},
            ${segDur},
            ${segDist},
            ${segPace},
            ${segSpeed},
            ${segBike},
            ${segSwim},
            ${rpe}
          )
          returning *
        `;
        if (segRows[0]) createdSegments.push(segRows[0]);
      }
    }

    if (payload.planned_session_id) {
      await sql`
        update public.planned_sessions
        set status = 'completed', updated_at = now()
        where id = ${payload.planned_session_id} and user_id = ${user.id}
      `;
    }

    revalidatePath("/endurance");
    revalidatePath("/calendar");
    revalidatePath("/");

    return {
      ok: true,
      data: {
        ...createdParent,
        segments: createdSegments,
      },
    };
  } catch (err) {
    const msg =
      err instanceof Error ? err.message : "Error desconocido en PostgreSQL.";
    return {
      ok: false,
      error: `No fue posible guardar la actividad de resistencia: ${msg}`,
    };
  }
}

export async function deleteEnduranceActivity(
  id: string
): Promise<ActionResult<{ id: string }>> {
  const user = await getAuthenticatedUser();
  if (!user) {
    return { ok: false, error: "Debes iniciar sesión para eliminar actividades." };
  }

  if (!id) {
    return { ok: false, error: "Identificador de actividad inválido." };
  }

  try {
    await sql`
      delete from public.completed_activities
      where parent_brick_id = ${id} and user_id = ${user.id}
    `;

    await sql`
      delete from public.completed_activities
      where id = ${id} and user_id = ${user.id}
    `;

    revalidatePath("/endurance");
    revalidatePath("/calendar");
    revalidatePath("/");

    return { ok: true, data: { id } };
  } catch (err) {
    const msg =
      err instanceof Error ? err.message : "Error desconocido en PostgreSQL.";
    return {
      ok: false,
      error: `No fue posible eliminar la actividad de resistencia: ${msg}`,
    };
  }
}

export interface ImportedActivityPayload {
  source: "gpx" | "fit";
  external_id: string;
  activity_date: string;
  discipline: "run" | "bike" | "swim";
  title: string;
  duration_min: number;
  distance_km: number | null;
  elevation_gain_m: number | null;
  avg_cadence: number | null;
  avg_hr: number | null;
  max_hr: number | null;
  bike_type: BikeType | null;
  rpe: number | null;
  notes: string | null;
}

export async function saveImportedActivity(
  payload: ImportedActivityPayload
): Promise<ActionResult<{ id: string }>> {
  const user = await getAuthenticatedUser();
  if (!user) {
    return { ok: false, error: "Debes iniciar sesión para importar actividades." };
  }

  if (payload.source !== "gpx" && payload.source !== "fit") {
    return { ok: false, error: "El formato de archivo no es válido." };
  }
  if (!payload.external_id?.trim()) {
    return { ok: false, error: "No se pudo identificar la actividad importada." };
  }
  if (!["run", "bike", "swim"].includes(payload.discipline)) {
    return { ok: false, error: "La disciplina seleccionada no es válida." };
  }
  if (!ISO_DATE_REGEX.test(payload.activity_date)) {
    return { ok: false, error: "La fecha seleccionada no es válida." };
  }
  const title = payload.title.trim();
  if (!title) return { ok: false, error: "El título es obligatorio." };

  const durationMin = Math.round(Number(payload.duration_min));
  if (!Number.isInteger(durationMin) || durationMin <= 0) {
    return { ok: false, error: "La duración debe ser mayor a 0 minutos." };
  }

  let rpe: number | null = null;
  if (payload.rpe !== null && payload.rpe !== undefined) {
    rpe = Math.round(Number(payload.rpe));
    if (Number.isNaN(rpe) || rpe < 1 || rpe > 10) {
      return { ok: false, error: "El RPE debe estar entre 1 y 10." };
    }
  }

  const distanceKm = toOptionalDistanceKm(payload.distance_km);
  const bikeType =
    payload.discipline === "bike" &&
    payload.bike_type &&
    VALID_BIKE_TYPES.includes(payload.bike_type)
      ? payload.bike_type
      : null;

  const avgPace =
    payload.discipline === "bike"
      ? null
      : computePaceSecPerKm(durationMin, distanceKm);
  const avgSpeed =
    payload.discipline === "bike"
      ? computeSpeedKmh(durationMin, distanceKm)
      : null;

  try {
    const rows = await sql<{ id: string }[]>`
      insert into public.completed_activities (
        user_id,
        activity_date,
        discipline,
        source,
        external_id,
        title,
        duration_min,
        distance_km,
        elevation_gain_m,
        avg_pace_sec_km,
        avg_speed_kmh,
        avg_cadence,
        avg_hr,
        max_hr,
        bike_type,
        rpe,
        notes
      )
      values (
        ${user.id},
        ${payload.activity_date},
        ${payload.discipline},
        ${payload.source},
        ${payload.external_id.trim()},
        ${title},
        ${durationMin},
        ${distanceKm},
        ${toOptionalPositiveInt(payload.elevation_gain_m)},
        ${avgPace},
        ${avgSpeed},
        ${toOptionalPositiveInt(payload.avg_cadence)},
        ${toOptionalPositiveInt(payload.avg_hr)},
        ${toOptionalPositiveInt(payload.max_hr)},
        ${bikeType},
        ${rpe},
        ${payload.notes?.trim() || null}
      )
      on conflict (user_id, source, external_id) do nothing
      returning id
    `;

    if (rows.length === 0) {
      return {
        ok: false,
        error: "Esta actividad ya fue importada anteriormente.",
      };
    }

    revalidatePath("/endurance");
    revalidatePath("/");
    return { ok: true, data: { id: rows[0].id } };
  } catch (err) {
    const msg =
      err instanceof Error ? err.message : "Error desconocido en PostgreSQL.";
    return {
      ok: false,
      error: `No se pudo guardar la actividad importada: ${msg}`,
    };
  }
}
