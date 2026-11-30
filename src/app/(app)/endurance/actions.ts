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
  avg_pace_sec_km?: number | null;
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
  totalSeconds: number,
  distanceKm: number | null
): number | null {
  if (!distanceKm || distanceKm <= 0 || totalSeconds <= 0) return null;
  return Math.round(totalSeconds / distanceKm);
}

function computeSpeedKmh(
  totalSeconds: number,
  distanceKm: number | null
): number | null {
  if (!distanceKm || distanceKm <= 0 || totalSeconds <= 0) return null;
  return Math.round((distanceKm / (totalSeconds / 3600)) * 100) / 100;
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

  if (!isValidISODate(payload.activity_date)) {
    return {
      ok: false,
      error: "La fecha seleccionada no es válida (formato YYYY-MM-DD real).",
    };
  }

  const title = (payload.title ?? "").trim();
  if (!title) {
    return { ok: false, error: "El título de la actividad es obligatorio." };
  }
  if (title.length > 140) {
    return {
      ok: false,
      error: "El título no puede superar los 140 caracteres.",
    };
  }

  const durCheck = validateOptionalNumber(
    payload.duration_min,
    "La duración (min)",
    { min: 1, max: 1440, integer: true }
  );
  if (!durCheck.ok) return durCheck;
  if (durCheck.value === null) {
    return { ok: false, error: "La duración en minutos es obligatoria." };
  }
  const durationMin = durCheck.value;

  const secCheck = validateOptionalNumber(
    payload.duration_sec,
    "Los segundos adicionales",
    { min: 0, max: 59, integer: true }
  );
  if (!secCheck.ok) return secCheck;
  const durationSec = secCheck.value;

  const rpeCheck = validateOptionalNumber(payload.rpe, "El RPE", {
    min: 1,
    max: 10,
    integer: true,
  });
  if (!rpeCheck.ok) return rpeCheck;
  const rpe = rpeCheck.value;

  const distCheck = validateOptionalNumber(
    payload.distance_km,
    "La distancia (km)",
    { min: 0, max: 1000, decimals: 2 }
  );
  if (!distCheck.ok) return distCheck;
  const distanceKm = distCheck.value;

  const elevCheck = validateOptionalNumber(
    payload.elevation_gain_m,
    "El desnivel positivo (m)",
    { min: 0, max: 15000, integer: true }
  );
  if (!elevCheck.ok) return elevCheck;
  const elevationGainM = elevCheck.value;

  const cadCheck = validateOptionalNumber(
    payload.avg_cadence,
    "La cadencia media",
    { min: 1, max: 300, integer: true }
  );
  if (!cadCheck.ok) return cadCheck;
  const avgCadence = cadCheck.value;

  const avgHrCheck = validateOptionalNumber(
    payload.avg_hr,
    "La frecuencia cardíaca promedio",
    { min: 30, max: 250, integer: true }
  );
  if (!avgHrCheck.ok) return avgHrCheck;
  const avgHr = avgHrCheck.value;

  const maxHrCheck = validateOptionalNumber(
    payload.max_hr,
    "La frecuencia cardíaca máxima",
    { min: 30, max: 250, integer: true }
  );
  if (!maxHrCheck.ok) return maxHrCheck;
  const maxHr = maxHrCheck.value;

  if (avgHr !== null && maxHr !== null && avgHr > maxHr) {
    return {
      ok: false,
      error: "La FC promedio no puede ser mayor que la FC máxima.",
    };
  }

  const calCheck = validateOptionalNumber(
    payload.calories_kcal,
    "Las calorías (kcal)",
    { min: 0, max: 15000, integer: true }
  );
  if (!calCheck.ok) return calCheck;
  const caloriesKcal = calCheck.value;

  const speedCheck = validateOptionalNumber(
    payload.avg_speed_kmh,
    "La velocidad media (km/h)",
    { min: 0.1, max: 120, decimals: 2 }
  );
  if (!speedCheck.ok) return speedCheck;
  const manualSpeedKmh = speedCheck.value;

  const paceCheck = validateOptionalNumber(
    payload.avg_pace_sec_km,
    "El ritmo medio (seg/km)",
    { min: 60, max: 1800, integer: true }
  );
  if (!paceCheck.ok) return paceCheck;
  const manualPaceSecKm = paceCheck.value;

  const resistanceLevel = payload.resistance_level?.trim()
    ? payload.resistance_level.trim().slice(0, 120)
    : null;

  const notes = payload.notes?.trim() ? payload.notes.trim() : null;
  if (notes && notes.length > 2000) {
    return {
      ok: false,
      error: "Las notas no pueden superar los 2000 caracteres.",
    };
  }

  let plannedSessionId: string | null = null;
  if (payload.planned_session_id && payload.planned_session_id.trim() !== "") {
    const candidateId = payload.planned_session_id.trim();
    if (!isValidUuid(candidateId)) {
      return {
        ok: false,
        error: "El identificador de la sesión planificada no es válido.",
      };
    }
    plannedSessionId = candidateId;
  }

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

  const totalSeconds = durationMin * 60 + (durationSec ?? 0);

  const avgPaceSecKm =
    payload.discipline === "run" || payload.discipline === "swim"
      ? manualPaceSecKm ?? computePaceSecPerKm(totalSeconds, distanceKm)
      : null;

  const avgSpeedKmh =
    payload.discipline === "bike"
      ? manualSpeedKmh ?? computeSpeedKmh(totalSeconds, distanceKm)
      : null;

  try {
    await ensureEvolutionProColumns();

    if (plannedSessionId) {
      const ownedPlan = await sql<{ id: string }[]>`
        select id
        from public.planned_sessions
        where id = ${plannedSessionId} and user_id = ${user.id}
        limit 1
      `;
      if (ownedPlan.length === 0) {
        return {
          ok: false,
          error: "La sesión planificada seleccionada no existe o no pertenece a tu cuenta.",
        };
      }
    }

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
        ${plannedSessionId},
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
        ${notes}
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
          Math.round(Number(seg.duration_min)) > 0 &&
          Math.round(Number(seg.duration_min)) <= 1440
      );

      for (let idx = 0; idx < validSegments.length; idx++) {
        const seg = validSegments[idx];
        const segDur = Math.round(Number(seg.duration_min));
        const segDistCheck = validateOptionalNumber(
          seg.distance_km,
          "La distancia del bloque Brick",
          { min: 0, max: 1000, decimals: 2 }
        );
        const segDist = segDistCheck.ok ? segDistCheck.value : null;
        const segPace =
          seg.discipline === "run" || seg.discipline === "swim"
            ? computePaceSecPerKm(segDur * 60, segDist)
            : null;
        const segSpeed =
          seg.discipline === "bike" ? computeSpeedKmh(segDur * 60, segDist) : null;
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
            ${(seg.title ?? "").trim().slice(0, 140) || `Bloque ${idx + 1}`},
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

    if (plannedSessionId) {
      await sql`
        update public.planned_sessions
        set status = 'completed', updated_at = now()
        where id = ${plannedSessionId} and user_id = ${user.id}
      `;
    }

    revalidatePath("/endurance");
    revalidatePath("/calendar");
    revalidatePath("/report");
    revalidatePath("/");

    return {
      ok: true,
      data: {
        ...createdParent,
        segments: createdSegments,
      },
    };
  } catch (err) {
    return {
      ok: false,
      error: sanitizeServerError(
        "endurance/log",
        err,
        "No fue posible guardar la actividad de resistencia en PostgreSQL local."
      ),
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

  if (!isValidUuid(id)) {
    return { ok: false, error: "Identificador de actividad inválido." };
  }

  try {
    await sql`
      delete from public.completed_activities
      where parent_brick_id = ${id} and user_id = ${user.id}
    `;

    const deletedRows = await sql<{ id: string }[]>`
      delete from public.completed_activities
      where id = ${id} and user_id = ${user.id}
      returning id
    `;

    if (deletedRows.length === 0) {
      return {
        ok: false,
        error: "No se encontró la actividad o no tienes permisos para eliminarla.",
      };
    }

    revalidatePath("/endurance");
    revalidatePath("/calendar");
    revalidatePath("/report");
    revalidatePath("/");

    return { ok: true, data: { id } };
  } catch (err) {
    return {
      ok: false,
      error: sanitizeServerError(
        "endurance/delete",
        err,
        "No fue posible eliminar la actividad de resistencia."
      ),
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
  const externalId = payload.external_id?.trim() ?? "";
  if (!externalId || externalId.length > 200) {
    return { ok: false, error: "No se pudo identificar la actividad importada." };
  }
  if (!["run", "bike", "swim"].includes(payload.discipline)) {
    return { ok: false, error: "La disciplina seleccionada no es válida." };
  }
  if (!isValidISODate(payload.activity_date)) {
    return { ok: false, error: "La fecha seleccionada no es válida." };
  }
  const title = (payload.title ?? "").trim();
  if (!title) return { ok: false, error: "El título es obligatorio." };
  if (title.length > 140) {
    return { ok: false, error: "El título no puede superar los 140 caracteres." };
  }

  const durCheck = validateOptionalNumber(
    payload.duration_min,
    "La duración (min)",
    { min: 1, max: 1440, integer: true }
  );
  if (!durCheck.ok) return durCheck;
  if (durCheck.value === null) {
    return { ok: false, error: "La duración debe ser mayor a 0 minutos." };
  }
  const durationMin = durCheck.value;

  const rpeCheck = validateOptionalNumber(payload.rpe, "El RPE", {
    min: 1,
    max: 10,
    integer: true,
  });
  if (!rpeCheck.ok) return rpeCheck;
  const rpe = rpeCheck.value;

  const distCheck = validateOptionalNumber(
    payload.distance_km,
    "La distancia (km)",
    { min: 0, max: 1000, decimals: 2 }
  );
  if (!distCheck.ok) return distCheck;
  const distanceKm = distCheck.value;

  const elevCheck = validateOptionalNumber(
    payload.elevation_gain_m,
    "El desnivel positivo (m)",
    { min: 0, max: 15000, integer: true }
  );
  if (!elevCheck.ok) return elevCheck;

  const cadCheck = validateOptionalNumber(
    payload.avg_cadence,
    "La cadencia promedio",
    { min: 1, max: 300, integer: true }
  );
  if (!cadCheck.ok) return cadCheck;

  const avgHrCheck = validateOptionalNumber(
    payload.avg_hr,
    "La FC promedio",
    { min: 30, max: 250, integer: true }
  );
  if (!avgHrCheck.ok) return avgHrCheck;

  const maxHrCheck = validateOptionalNumber(
    payload.max_hr,
    "La FC máxima",
    { min: 30, max: 250, integer: true }
  );
  if (!maxHrCheck.ok) return maxHrCheck;

  if (
    avgHrCheck.value !== null &&
    maxHrCheck.value !== null &&
    avgHrCheck.value > maxHrCheck.value
  ) {
    return {
      ok: false,
      error: "La FC promedio no puede ser mayor que la FC máxima.",
    };
  }

  const notes = payload.notes?.trim() ? payload.notes.trim() : null;
  if (notes && notes.length > 2000) {
    return {
      ok: false,
      error: "Las notas no pueden superar los 2000 caracteres.",
    };
  }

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
        ${externalId},
        ${title},
        ${durationMin},
        ${distanceKm},
        ${elevCheck.value},
        ${avgPace},
        ${avgSpeed},
        ${cadCheck.value},
        ${avgHrCheck.value},
        ${maxHrCheck.value},
        ${bikeType},
        ${rpe},
        ${notes}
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
    revalidatePath("/report");
    revalidatePath("/");
    return { ok: true, data: { id: rows[0].id } };
  } catch (err) {
    return {
      ok: false,
      error: sanitizeServerError(
        "endurance/import",
        err,
        "No se pudo guardar la actividad importada en PostgreSQL local."
      ),
    };
  }
}

