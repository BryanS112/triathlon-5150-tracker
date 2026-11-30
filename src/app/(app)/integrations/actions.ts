"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { sql } from "@/lib/db";
import { getAuthenticatedUser } from "@/lib/session";
import { getValidStravaToken } from "@/lib/strava";
import { addDays, parseISODate, toISODate } from "@/lib/date-utils";
import { DISCIPLINE_CONFIG, SESSION_STATUS_CONFIG } from "@/lib/constants";
import { isValidISODate, sanitizeServerError } from "@/lib/validation";
import type {
  ActivityDiscipline,
  BikeType,
  IntegrationProvider,
  PlannedSession,
} from "@/types/database";

export type ActionResult<T = undefined> =
  | { ok: true; data: T }
  | { ok: false; error: string };

const NO_SESSION = "Debes iniciar sesión para continuar.";

/* ----------------------------- Calendar .ics ----------------------------- */

export async function generateIcsToken(): Promise<ActionResult> {
  const user = await getAuthenticatedUser();
  if (!user) return { ok: false, error: NO_SESSION };

  const token = randomBytes(24).toString("hex");
  const configJson = JSON.stringify({ ics_token: token });

  try {
    await sql`
      insert into public.integration_connections (
        user_id,
        provider,
        config,
        updated_at
      )
      values (
        ${user.id},
        'calendar_ics',
        ${configJson}::jsonb,
        now()
      )
      on conflict (user_id, provider) do update set
        config = excluded.config,
        updated_at = now()
    `;

    revalidatePath("/integrations");
    return { ok: true, data: undefined };
  } catch (err) {
    return {
      ok: false,
      error: sanitizeServerError(
        "integrations/generateIcsToken",
        err,
        "No se pudo generar el enlace privado del calendario."
      ),
    };
  }
}

/* -------------------------------- Conexiones ----------------------------- */

export async function disconnectProvider(
  provider: IntegrationProvider
): Promise<ActionResult> {
  if (!["strava", "notion", "calendar_ics"].includes(provider)) {
    return { ok: false, error: "Proveedor no válido." };
  }
  const user = await getAuthenticatedUser();
  if (!user) return { ok: false, error: NO_SESSION };

  try {
    await sql`
      delete from public.integration_connections
      where user_id = ${user.id} and provider = ${provider}
    `;

    revalidatePath("/integrations");
    revalidatePath("/calendar");
    revalidatePath("/endurance");
    return { ok: true, data: undefined };
  } catch (err) {
    return {
      ok: false,
      error: sanitizeServerError(
        "integrations/disconnect",
        err,
        "No se pudo desconectar la integración."
      ),
    };
  }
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
  const user = await getAuthenticatedUser();
  if (!user) return { ok: false, error: NO_SESSION };

  const tokenRes = await getValidStravaToken(user.id);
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
  let totalValid = 0;
  let inserted = 0;

  try {
    for (const a of activities) {
      const mapped = mapStravaSport(a.sport_type ?? a.type ?? "");
      if (!mapped) {
        ignored++;
        continue;
      }

      const activityDate = (a.start_date_local ?? "").slice(0, 10);
      if (!isValidISODate(activityDate)) {
        ignored++;
        continue;
      }

      totalValid++;

      const durationMin = Math.max(
        1,
        Math.min(1440, Math.round((a.moving_time || 60) / 60))
      );
      const distanceKm =
        a.distance > 0 ? Math.round((a.distance / 1000) * 100) / 100 : null;
      const elevationGainM =
        a.total_elevation_gain !== undefined && a.total_elevation_gain >= 0
          ? Math.round(a.total_elevation_gain)
          : null;
      const avgPaceSecKm =
        mapped.discipline !== "bike" && distanceKm
          ? Math.round((durationMin * 60) / distanceKm)
          : null;
      const avgSpeedKmh =
        mapped.discipline === "bike" && distanceKm
          ? Math.round((distanceKm / (durationMin / 60)) * 100) / 100
          : null;
      const avgCadence = a.average_cadence
        ? Math.round(
            mapped.discipline === "run"
              ? a.average_cadence * 2
              : a.average_cadence
          )
        : null;
      const avgHr = a.average_heartrate
        ? Math.round(a.average_heartrate)
        : null;
      const maxHr = a.max_heartrate ? Math.round(a.max_heartrate) : null;

      const resRows = await sql<{ id: string }[]>`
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
          bike_type
        )
        values (
          ${user.id},
          ${activityDate},
          ${mapped.discipline},
          'strava',
          ${String(a.id)},
          ${(a.name?.trim() || "Actividad de Strava").slice(0, 140)},
          ${durationMin},
          ${distanceKm},
          ${elevationGainM},
          ${avgPaceSecKm},
          ${avgSpeedKmh},
          ${avgCadence},
          ${avgHr},
          ${maxHr},
          ${mapped.bike}
        )
        on conflict (user_id, source, external_id) do nothing
        returning id
      `;

      if (resRows.length > 0) {
        inserted++;
      }
    }

    revalidatePath("/endurance");
    revalidatePath("/integrations");
    revalidatePath("/report");
    revalidatePath("/");
    return {
      ok: true,
      data: { inserted, duplicates: totalValid - inserted, ignored },
    };
  } catch (err) {
    return {
      ok: false,
      error: sanitizeServerError(
        "integrations/syncStrava",
        err,
        "No se pudieron guardar las actividades de Strava en PostgreSQL local."
      ),
    };
  }
}

/* --------------------------------- Notion -------------------------------- */

export async function saveNotionConfig(
  token: string,
  databaseId: string
): Promise<ActionResult> {
  const user = await getAuthenticatedUser();
  if (!user) return { ok: false, error: NO_SESSION };

  const cleanToken = (token ?? "").trim();
  const idMatch = (databaseId ?? "").replace(/-/g, "").match(/[a-f0-9]{32}/i);
  if (!cleanToken) return { ok: false, error: "El token de Notion es obligatorio." };
  if (cleanToken.length < 16 || cleanToken.length > 256 || /\s/.test(cleanToken)) {
    return { ok: false, error: "El formato del token de Notion no es válido." };
  }
  if (!idMatch) return { ok: false, error: "El ID de la base de datos no es válido." };

  const configJson = JSON.stringify({ database_id: idMatch[0].toLowerCase() });

  try {
    await sql`
      insert into public.integration_connections (
        user_id,
        provider,
        access_token,
        config,
        updated_at
      )
      values (
        ${user.id},
        'notion',
        ${cleanToken},
        ${configJson}::jsonb,
        now()
      )
      on conflict (user_id, provider) do update set
        access_token = excluded.access_token,
        config = excluded.config,
        updated_at = now()
    `;

    revalidatePath("/integrations");
    revalidatePath("/calendar");
    return { ok: true, data: undefined };
  } catch (err) {
    return {
      ok: false,
      error: sanitizeServerError(
        "integrations/saveNotionConfig",
        err,
        "No se pudo guardar la configuración de Notion."
      ),
    };
  }
}

const NOTION_HEADERS = (token: string) => ({
  Authorization: `Bearer ${token}`,
  "Notion-Version": "2022-06-28",
  "Content-Type": "application/json",
});

type NotionSchemaProps = Record<string, { type?: string }>;

function findPropByNameOrType(
  schema: NotionSchemaProps | null,
  candidates: string[],
  expectedType?: string
): { name: string; type: string } | null {
  if (!schema) return null;
  const entries = Object.entries(schema);
  for (const cand of candidates) {
    const found = entries.find(
      ([k, v]) =>
        k.toLowerCase() === cand.toLowerCase() &&
        (!expectedType || v.type === expectedType)
    );
    if (found) return { name: found[0], type: found[1].type ?? "" };
  }
  if (expectedType) {
    const fallback = entries.find(([, v]) => v.type === expectedType);
    if (fallback) return { name: fallback[0], type: fallback[1].type ?? "" };
  }
  return null;
}

function setFlexibleNotionField(
  properties: Record<string, unknown>,
  schema: NotionSchemaProps | null,
  candidates: string[],
  textValue: string,
  numValue?: number | null
) {
  if (!schema) return;
  const entries = Object.entries(schema);
  for (const cand of candidates) {
    const match = entries.find(([k]) => k.toLowerCase() === cand.toLowerCase());
    if (!match) continue;
    const [propName, meta] = match;
    const t = meta.type;
    if (t === "number") {
      properties[propName] = { number: numValue ?? null };
      return;
    }
    if (t === "select") {
      if (textValue) properties[propName] = { select: { name: textValue } };
      return;
    }
    if (t === "status") {
      if (textValue) properties[propName] = { status: { name: textValue } };
      return;
    }
    if (t === "rich_text") {
      properties[propName] = {
        rich_text: textValue
          ? [{ text: { content: textValue.slice(0, 2000) } }]
          : [],
      };
      return;
    }
  }
}

function computeEndDateTime(
  isoDate: string,
  timeHHMM: string,
  durationMin: number
): { endDateISO: string; endTimeHHMM: string } {
  const [h, m] = timeHHMM.split(":").map(Number);
  const total = h * 60 + m + durationMin;
  const dayOffset = Math.floor(total / 1440);
  const mins = ((total % 1440) + 1440) % 1440;
  const endDateISO = dayOffset
    ? toISODate(addDays(parseISODate(isoDate), dayOffset))
    : isoDate;
  const hh = String(Math.floor(mins / 60)).padStart(2, "0");
  const mm = String(mins % 60).padStart(2, "0");
  return { endDateISO, endTimeHHMM: `${hh}:${mm}` };
}

function buildNotionProperties(
  s: PlannedSession,
  schema: NotionSchemaProps | null = null
) {
  const time = s.scheduled_time ? s.scheduled_time.slice(0, 5) : null;
  const dur =
    s.target_duration_min && s.target_duration_min > 0
      ? s.target_duration_min
      : 60;
  const endInfo = time ? computeEndDateTime(s.scheduled_date, time, dur) : null;
  const timeRange = time && endInfo ? `${time} – ${endInfo.endTimeHHMM}` : time;
  const discLabel = DISCIPLINE_CONFIG[s.discipline].label;
  const statusLabel = SESSION_STATUS_CONFIG[s.status].label;
  const titleWithTime = timeRange ? `${timeRange} | ${s.title}` : s.title;
  const dateObj =
    time && endInfo
      ? {
          start: `${s.scheduled_date}T${time}:00`,
          end: `${endInfo.endDateISO}T${endInfo.endTimeHHMM}:00`,
          time_zone: "America/Bogota",
        }
      : { start: s.scheduled_date };

  if (!schema) {
    return {
      Nombre: { title: [{ text: { content: titleWithTime.slice(0, 200) } }] },
      Fecha: { date: dateObj },
      Disciplina: { select: { name: discLabel } },
      Estado: { select: { name: statusLabel } },
      "Duración (min)": { number: s.target_duration_min ?? null },
      Notas: {
        rich_text: s.notes ? [{ text: { content: s.notes.slice(0, 2000) } }] : [],
      },
    };
  }

  const properties: Record<string, unknown> = {};
  const titleProp = findPropByNameOrType(
    schema,
    ["Name", "Nombre", "Título", "Sesion", "Sesión"],
    "title"
  );
  if (titleProp) {
    properties[titleProp.name] = {
      title: [{ text: { content: titleWithTime.slice(0, 200) } }],
    };
  }

  const dateProp = findPropByNameOrType(
    schema,
    ["Date", "Fecha"],
    "date"
  );
  if (dateProp) {
    properties[dateProp.name] = { date: dateObj };
  }

  setFlexibleNotionField(
    properties,
    schema,
    ["Hora", "Time", "Horario"],
    timeRange ?? ""
  );
  setFlexibleNotionField(
    properties,
    schema,
    ["Disciplina", "Discipline", "Tipo"],
    discLabel
  );
  setFlexibleNotionField(
    properties,
    schema,
    ["Estado", "Status"],
    statusLabel
  );
  setFlexibleNotionField(
    properties,
    schema,
    ["Duración", "Duración (min)", "Duracion", "Duration"],
    s.target_duration_min != null ? `${s.target_duration_min} min` : "",
    s.target_duration_min ?? null
  );
  setFlexibleNotionField(
    properties,
    schema,
    ["RPE", "RPE objetivo"],
    s.target_rpe != null ? String(s.target_rpe) : "",
    s.target_rpe != null ? Number(s.target_rpe) : null
  );
  setFlexibleNotionField(
    properties,
    schema,
    ["Detalle / Rutina", "Notas", "Rutina", "Detalle", "Notes"],
    s.notes ?? ""
  );

  return properties;
}

function buildNotionPageChildren(s: PlannedSession) {
  const time = s.scheduled_time ? s.scheduled_time.slice(0, 5) : "Sin hora";
  const discLabel = DISCIPLINE_CONFIG[s.discipline].label;
  const summaryLine = `Disciplina: ${discLabel} · Fecha: ${s.scheduled_date} (${time}) · Duración: ${s.target_duration_min ?? 0} min · RPE: ${s.target_rpe ?? "—"}/10`;
  const blocks: Array<Record<string, unknown>> = [
    {
      object: "block",
      type: "paragraph",
      paragraph: {
        rich_text: [{ type: "text", text: { content: summaryLine } }],
      },
    },
  ];
  if (s.notes) {
    blocks.push({
      object: "block",
      type: "paragraph",
      paragraph: {
        rich_text: [{ type: "text", text: { content: s.notes.slice(0, 2000) } }],
      },
    });
  }
  return blocks;
}

async function fetchNotionDatabaseSchema(
  token: string,
  databaseId: string
): Promise<NotionSchemaProps | null> {
  try {
    const res = await fetch(`https://api.notion.com/v1/databases/${databaseId}`, {
      method: "GET",
      headers: NOTION_HEADERS(token),
      cache: "no-store",
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { properties?: NotionSchemaProps };
    return data.properties ?? null;
  } catch {
    return null;
  }
}

async function notionError(res: Response): Promise<string> {
  if (res.status === 401) return "Notion rechazó el token. Revísalo en Integraciones.";
  if (res.status === 404)
    return "No se encontró la base de datos. Comparte la base con tu integración en Notion.";
  if (res.status === 400)
    return "Las propiedades de la base en Notion no coinciden o faltan columnas requeridas.";
  if (res.status === 429) return "Notion está limitando las solicitudes. Espera un momento.";
  return "Notion devolvió un error inesperado.";
}

async function syncSessionsListToNotion(
  userId: string,
  token: string,
  databaseId: string,
  sessions: PlannedSession[]
): Promise<ActionResult<{ created: number; updated: number; total: number }>> {
  const schema = await fetchNotionDatabaseSchema(token, databaseId);
  let created = 0;
  let updated = 0;

  const createPage = async (s: PlannedSession): Promise<ActionResult> => {
    const res = await fetch("https://api.notion.com/v1/pages", {
      method: "POST",
      headers: NOTION_HEADERS(token),
      body: JSON.stringify({
        parent: { database_id: databaseId },
        properties: buildNotionProperties(s, schema),
        children: buildNotionPageChildren(s),
      }),
      cache: "no-store",
    });
    if (!res.ok) return { ok: false, error: await notionError(res) };
    const page = (await res.json()) as { id: string };
    await sql`
      update public.planned_sessions
      set notion_page_id = ${page.id}
      where id = ${s.id} and user_id = ${userId}
    `;
    created++;
    return { ok: true, data: undefined };
  };

  try {
    for (const s of sessions) {
      if (s.notion_page_id) {
        const res = await fetch(`https://api.notion.com/v1/pages/${s.notion_page_id}`, {
          method: "PATCH",
          headers: NOTION_HEADERS(token),
          body: JSON.stringify({ properties: buildNotionProperties(s, schema) }),
          cache: "no-store",
        });
        if (res.ok) {
          updated++;
          continue;
        }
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
  revalidatePath("/integrations");
  return { ok: true, data: { created, updated, total: sessions.length } };
}

export async function syncWeekToNotion(
  weekStartISO: string
): Promise<ActionResult<{ created: number; updated: number }>> {
  const user = await getAuthenticatedUser();
  if (!user) return { ok: false, error: NO_SESSION };
  if (!isValidISODate(weekStartISO)) {
    return { ok: false, error: "La fecha de la semana no es válida." };
  }

  let token: string;
  let databaseId: string;
  let sessions: PlannedSession[];

  try {
    const connRows = await sql<
      { access_token: string | null; config: { database_id?: string } | null }[]
    >`
      select access_token, config
      from public.integration_connections
      where user_id = ${user.id} and provider = 'notion'
      limit 1
    `;
    const conn = connRows[0];
    const dbId = conn?.config?.database_id;
    if (!conn?.access_token || !dbId) {
      return { ok: false, error: "Notion no está conectado." };
    }
    token = conn.access_token;
    databaseId = dbId;

    const weekEnd = toISODate(addDays(parseISODate(weekStartISO), 6));
    sessions = await sql<PlannedSession[]>`
      select *
      from public.planned_sessions
      where user_id = ${user.id}
        and scheduled_date >= ${weekStartISO}
        and scheduled_date <= ${weekEnd}
      order by scheduled_date asc, scheduled_time asc nulls last
    `;
  } catch (err) {
    return {
      ok: false,
      error: sanitizeServerError(
        "integrations/syncWeekToNotion",
        err,
        "No se pudo consultar la configuración o sesiones para sincronizar con Notion."
      ),
    };
  }

  const res = await syncSessionsListToNotion(user.id, token, databaseId, sessions);
  if (!res.ok) return res;
  return { ok: true, data: { created: res.data.created, updated: res.data.updated } };
}

export async function syncAllPlannedToNotion(): Promise<
  ActionResult<{ created: number; updated: number; total: number }>
> {
  const user = await getAuthenticatedUser();
  if (!user) return { ok: false, error: NO_SESSION };

  let token: string;
  let databaseId: string;
  let sessions: PlannedSession[];

  try {
    const connRows = await sql<
      { access_token: string | null; config: { database_id?: string } | null }[]
    >`
      select access_token, config
      from public.integration_connections
      where user_id = ${user.id} and provider = 'notion'
      limit 1
    `;
    const conn = connRows[0];
    const dbId = conn?.config?.database_id;
    if (!conn?.access_token || !dbId) {
      return {
        ok: false,
        error:
          "Configura primero tu Token y Database ID de Notion, o usa los botones de descarga CSV / Markdown debajo.",
      };
    }
    token = conn.access_token;
    databaseId = dbId;

    sessions = await sql<PlannedSession[]>`
      select *
      from public.planned_sessions
      where user_id = ${user.id}
        and scheduled_date >= '2026-11-30'
      order by scheduled_date asc, scheduled_time asc nulls last
    `;
  } catch (err) {
    return {
      ok: false,
      error: sanitizeServerError(
        "integrations/syncAllPlannedToNotion",
        err,
        "No se pudieron consultar las sesiones planificadas para sincronizar con Notion."
      ),
    };
  }

  return await syncSessionsListToNotion(user.id, token, databaseId, sessions);
}

function escapeCsvCell(value: string): string {
  const normalized = value.replace(/\r?\n/g, " ");
  if (/[",\n;]/.test(normalized)) {
    return `"${normalized.replace(/"/g, '""')}"`;
  }
  return normalized;
}

export async function exportPlannedSessionsForNotion(): Promise<
  ActionResult<{ csv: string; markdown: string; count: number }>
> {
  const user = await getAuthenticatedUser();
  if (!user) return { ok: false, error: NO_SESSION };

  try {
    const sessions = await sql<PlannedSession[]>`
      select *
      from public.planned_sessions
      where user_id = ${user.id}
        and scheduled_date >= '2026-11-30'
      order by scheduled_date asc, scheduled_time asc nulls last
    `;

    const headers = [
      "Name",
      "Date",
      "End Date",
      "Hora",
      "Disciplina",
      "Duración",
      "RPE",
      "Detalle / Rutina",
      "Estado",
    ];
    const csvRows: string[] = [headers.join(",")];
    const mdLines: string[] = [
      "# Horario Maestro de Vacaciones (Triatlón 5150 + Ciberseguridad + Inglés) — Brayan Sandoval",
      "",
      "**Vigencia:** `2026-11-30` al `2027-01-24` (8 semanas · 184 bloques)",
      "",
      "| Name | Date | Hora | Disciplina | Duración | RPE | Detalle / Rutina | Estado |",
      "| --- | --- | --- | --- | --- | --- | --- | --- |",
    ];

    for (const s of sessions) {
      const time = s.scheduled_time ? s.scheduled_time.slice(0, 5) : "06:00";
      const dur =
        s.target_duration_min && s.target_duration_min > 0
          ? s.target_duration_min
          : 60;
      const endInfo = computeEndDateTime(s.scheduled_date, time, dur);
      const timeRange = `${time} – ${endInfo.endTimeHHMM}`;
      const discLabel = DISCIPLINE_CONFIG[s.discipline].label;
      const statusLabel = SESSION_STATUS_CONFIG[s.status].label;
      const nameCol = `${timeRange} | ${s.title}`;
      const dateCol = `${s.scheduled_date}T${time}:00-05:00`;
      const endDateCol = `${endInfo.endDateISO}T${endInfo.endTimeHHMM}:00-05:00`;
      const durCol = s.target_duration_min != null ? `${s.target_duration_min} min` : "";
      const rpeCol = s.target_rpe != null ? String(s.target_rpe) : "";
      const detailCol = s.notes ?? "";

      csvRows.push(
        [
          escapeCsvCell(nameCol),
          escapeCsvCell(dateCol),
          escapeCsvCell(endDateCol),
          escapeCsvCell(timeRange),
          escapeCsvCell(discLabel),
          escapeCsvCell(durCol),
          escapeCsvCell(rpeCol),
          escapeCsvCell(detailCol),
          escapeCsvCell(statusLabel),
        ].join(",")
      );

      const safeMd = (txt: string) => txt.replace(/\|/g, "·").replace(/\r?\n/g, " ");
      mdLines.push(
        `| ${safeMd(nameCol)} | ${s.scheduled_date} ${timeRange} | ${timeRange} | ${discLabel} | ${durCol} | ${rpeCol} | ${safeMd(detailCol)} | ${statusLabel} |`
      );
    }

    return {
      ok: true,
      data: {
        csv: "\uFEFF" + csvRows.join("\r\n"),
        markdown: mdLines.join("\n"),
        count: sessions.length,
      },
    };
  } catch (err) {
    return {
      ok: false,
      error: sanitizeServerError(
        "integrations/exportPlannedSessionsForNotion",
        err,
        "No se pudo generar la exportación para Notion."
      ),
    };
  }
}

