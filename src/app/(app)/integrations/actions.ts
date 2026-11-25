"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getValidStravaToken } from "@/lib/strava";
import { addDays, parseISODate, toISODate } from "@/lib/date-utils";
import { DISCIPLINE_CONFIG, SESSION_STATUS_CONFIG } from "@/lib/constants";
import type {
  ActivityDiscipline,
  BikeType,
  IntegrationProvider,
  PlannedSession,
} from "@/types/database";

export type ActionResult<T = undefined> =
  | { ok: true; data: T }
  | { ok: false; error: string };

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

const NO_SESSION = "Debes iniciar sesión para continuar.";

/* ----------------------------- Calendar .ics ----------------------------- */

export async function generateIcsToken(): Promise<ActionResult> {
  const ctx = await getAuthenticatedContext();
  if (!ctx) return { ok: false, error: NO_SESSION };

  const token = randomBytes(24).toString("hex");
  const { error } = await ctx.supabase.from("integration_connections").upsert(
    {
      user_id: ctx.user.id,
      provider: "calendar_ics",
      config: { ics_token: token },
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id,provider" }
  );

  if (error) {
    return {
      ok: false,
      error: `No se pudo generar el enlace del calendario: ${error.message}`,
    };
  }
  revalidatePath("/integrations");
  return { ok: true, data: undefined };
}

/* -------------------------------- Conexiones ----------------------------- */

export async function disconnectProvider(
  provider: IntegrationProvider
): Promise<ActionResult> {
  if (!["strava", "notion", "calendar_ics"].includes(provider)) {
    return { ok: false, error: "Proveedor no válido." };
  }
  const ctx = await getAuthenticatedContext();
  if (!ctx) return { ok: false, error: NO_SESSION };

  const { error } = await ctx.supabase
    .from("integration_connections")
    .delete()
    .eq("user_id", ctx.user.id)
    .eq("provider", provider);

  if (error) {
    return {
      ok: false,
      error: `No se pudo desconectar la integración: ${error.message}`,
    };
  }
  revalidatePath("/integrations");
  revalidatePath("/calendar");
  revalidatePath("/endurance");
  return { ok: true, data: undefined };
}

/* --------------------------------- Strava -------------------------------- */

interface StravaActivity {
  id: number;
  name: string;
  type?: string;
  sport_type?: string;
  start_date_local: string;
  moving_time: number;
  distance: number;
  total_elevation_gain?: number;
  average_heartrate?: number;
  max_heartrate?: number;
  average_cadence?: number;
}

function mapStravaSport(
  sport: string
): { discipline: ActivityDiscipline; bike: BikeType | null } | null {
  if (sport === "Run") return { discipline: "run", bike: null };
  if (sport === "Swim") return { discipline: "swim", bike: null };
  if (sport === "Ride") return { discipline: "bike", bike: "road" };
  if (sport === "VirtualRide") return { discipline: "bike", bike: "stationary" };
  if (sport === "MountainBikeRide") return { discipline: "bike", bike: "mtb" };
  return null;
}

export async function syncStravaActivities(): Promise<
  ActionResult<{ inserted: number; duplicates: number; ignored: number }>
> {
  const ctx = await getAuthenticatedContext();
  if (!ctx) return { ok: false, error: NO_SESSION };

  const tokenRes = await getValidStravaToken(ctx.supabase, ctx.user.id);
  if (!tokenRes.ok) return { ok: false, error: tokenRes.error };

  let activities: StravaActivity[];
  try {
    const res = await fetch(
      "https://www.strava.com/api/v3/athlete/activities?per_page=30",
      {
        headers: { Authorization: `Bearer ${tokenRes.token}` },
        cache: "no-store",
      }
    );
    if (!res.ok) {
      return {
        ok: false,
        error:
          res.status === 401
            ? "Strava rechazó la sesión. Vuelve a conectarla."
            : "No se pudo consultar Strava. Inténtalo de nuevo.",
      };
    }
    activities = (await res.json()) as StravaActivity[];
  } catch {
    return { ok: false, error: "No se pudo conectar con Strava." };
  }

  let ignored = 0;
  const rows: Record<string, unknown>[] = [];

  for (const a of activities) {
    const mapped = mapStravaSport(a.sport_type ?? a.type ?? "");
    if (!mapped) {
      ignored++;
      continue;
    }
    const durationMin = Math.max(1, Math.round(a.moving_time / 60));
    const distanceKm = a.distance > 0 ? Math.round((a.distance / 1000) * 100) / 100 : null;

    rows.push({
      user_id: ctx.user.id,
      activity_date: a.start_date_local.slice(0, 10),
      discipline: mapped.discipline,
      source: "strava",
      external_id: String(a.id),
      title: a.name?.trim() || "Actividad de Strava",
      duration_min: durationMin,
      distance_km: distanceKm,
      elevation_gain_m:
        a.total_elevation_gain !== undefined
          ? Math.round(a.total_elevation_gain)
          : null,
      avg_pace_sec_km:
        mapped.discipline !== "bike" && distanceKm
          ? Math.round((durationMin * 60) / distanceKm)
          : null,
      avg_speed_kmh:
        mapped.discipline === "bike" && distanceKm
          ? Math.round((distanceKm / (durationMin / 60)) * 100) / 100
          : null,
      avg_cadence: a.average_cadence
        ? Math.round(
            mapped.discipline === "run" ? a.average_cadence * 2 : a.average_cadence
          )
        : null,
      avg_hr: a.average_heartrate ? Math.round(a.average_heartrate) : null,
      max_hr: a.max_heartrate ? Math.round(a.max_heartrate) : null,
      bike_type: mapped.bike,
    });
  }

  let inserted = 0;
  if (rows.length > 0) {
    // Nunca se envía session_load (columna GENERATED)
    const { data, error } = await ctx.supabase
      .from("completed_activities")
      .upsert(rows, {
        onConflict: "user_id,source,external_id",
        ignoreDuplicates: true,
      })
      .select("id");

    if (error) {
      return {
        ok: false,
        error: `No se pudieron guardar las actividades de Strava: ${error.message}`,
      };
    }
    inserted = data?.length ?? 0;
  }

  revalidatePath("/endurance");
  revalidatePath("/integrations");
  revalidatePath("/");
  return {
    ok: true,
    data: { inserted, duplicates: rows.length - inserted, ignored },
  };
}

/* --------------------------------- Notion -------------------------------- */

export async function saveNotionConfig(
  token: string,
  databaseId: string
): Promise<ActionResult> {
  const ctx = await getAuthenticatedContext();
  if (!ctx) return { ok: false, error: NO_SESSION };

  const cleanToken = token.trim();
  // Acepta URL completa o ID con/sin guiones
  const idMatch = databaseId.replace(/-/g, "").match(/[a-f0-9]{32}/i);
  if (!cleanToken) return { ok: false, error: "El token de Notion es obligatorio." };
  if (!idMatch) return { ok: false, error: "El ID de la base de datos no es válido." };

  const { error } = await ctx.supabase.from("integration_connections").upsert(
    {
      user_id: ctx.user.id,
      provider: "notion",
      access_token: cleanToken,
      config: { database_id: idMatch[0].toLowerCase() },
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id,provider" }
  );

  if (error) {
    return {
      ok: false,
      error: `No se pudo guardar la configuración de Notion: ${error.message}`,
    };
  }
  revalidatePath("/integrations");
  revalidatePath("/calendar");
  return { ok: true, data: undefined };
}

const NOTION_HEADERS = (token: string) => ({
  Authorization: `Bearer ${token}`,
  "Notion-Version": "2022-06-28",
  "Content-Type": "application/json",
});

function buildNotionProperties(s: PlannedSession) {
  const properties: Record<string, unknown> = {
    Nombre: { title: [{ text: { content: s.title.slice(0, 200) } }] },
    Fecha: {
      date: s.scheduled_time
        ? {
            start: `${s.scheduled_date}T${s.scheduled_time.slice(0, 5)}:00`,
            time_zone: "America/Bogota",
          }
        : { start: s.scheduled_date },
    },
    Disciplina: { select: { name: DISCIPLINE_CONFIG[s.discipline].label } },
    Estado: { select: { name: SESSION_STATUS_CONFIG[s.status].label } },
    "Duración (min)": { number: s.target_duration_min ?? null },
    Notas: {
      rich_text: s.notes ? [{ text: { content: s.notes.slice(0, 2000) } }] : [],
    },
  };
  return properties;
}

async function notionError(res: Response): Promise<string> {
  if (res.status === 401) return "Notion rechazó el token. Revísalo en Integraciones.";
  if (res.status === 404)
    return "No se encontró la base de datos. Comparte la base con tu integración en Notion.";
  if (res.status === 400)
    return "Las propiedades de la base no coinciden (Nombre, Fecha, Disciplina, Estado, Duración (min), Notas).";
  if (res.status === 429) return "Notion está limitando las solicitudes. Espera un momento.";
  return "Notion devolvió un error inesperado.";
}

export async function syncWeekToNotion(
  weekStartISO: string
): Promise<ActionResult<{ created: number; updated: number }>> {
  const ctx = await getAuthenticatedContext();
  if (!ctx) return { ok: false, error: NO_SESSION };
  if (!ISO_DATE_REGEX.test(weekStartISO)) {
    return { ok: false, error: "La fecha de la semana no es válida." };
  }

  const { data: conn } = await ctx.supabase
    .from("integration_connections")
    .select("access_token, config")
    .eq("user_id", ctx.user.id)
    .eq("provider", "notion")
    .maybeSingle();

  const databaseId = (conn?.config as { database_id?: string } | null)?.database_id;
  if (!conn?.access_token || !databaseId) {
    return { ok: false, error: "Notion no está conectado." };
  }
  const token = conn.access_token as string;

  const weekEnd = toISODate(addDays(parseISODate(weekStartISO), 6));
  const { data: sessions, error } = await ctx.supabase
    .from("planned_sessions")
    .select("*")
    .eq("user_id", ctx.user.id)
    .gte("scheduled_date", weekStartISO)
    .lte("scheduled_date", weekEnd)
    .order("scheduled_date", { ascending: true });

  if (error) return { ok: false, error: "No se pudieron leer las sesiones de la semana." };

  let created = 0;
  let updated = 0;

  const createPage = async (s: PlannedSession): Promise<ActionResult> => {
    const res = await fetch("https://api.notion.com/v1/pages", {
      method: "POST",
      headers: NOTION_HEADERS(token),
      body: JSON.stringify({
        parent: { database_id: databaseId },
        properties: buildNotionProperties(s),
      }),
      cache: "no-store",
    });
    if (!res.ok) return { ok: false, error: await notionError(res) };
    const page = (await res.json()) as { id: string };
    await ctx.supabase
      .from("planned_sessions")
      .update({ notion_page_id: page.id })
      .eq("id", s.id)
      .eq("user_id", ctx.user.id);
    created++;
    return { ok: true, data: undefined };
  };

  try {
    for (const s of (sessions as PlannedSession[]) ?? []) {
      if (s.notion_page_id) {
        const res = await fetch(`https://api.notion.com/v1/pages/${s.notion_page_id}`, {
          method: "PATCH",
          headers: NOTION_HEADERS(token),
          body: JSON.stringify({ properties: buildNotionProperties(s) }),
          cache: "no-store",
        });
        if (res.ok) {
          updated++;
          continue;
        }
        // Página borrada/archivada en Notion: se vuelve a crear
        if (res.status === 404) {
          const r = await createPage(s);
          if (!r.ok) return r;
          continue;
        }
        return { ok: false, error: await notionError(res) };
      }
      const r = await createPage(s);
      if (!r.ok) return r;
    }
  } catch {
    return { ok: false, error: "No se pudo conectar con Notion." };
  }

  revalidatePath("/calendar");
  return { ok: true, data: { created, updated } };
}
