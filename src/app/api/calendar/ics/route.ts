import { timingSafeEqual } from "node:crypto";
import { connection } from "next/server";
import { sql } from "@/lib/db";
import { getTodayISO } from "@/lib/today";
import { addDays, parseISODate, toISODate } from "@/lib/date-utils";
import { DISCIPLINE_CONFIG, SESSION_STATUS_CONFIG } from "@/lib/constants";
import { sanitizeServerError } from "@/lib/validation";
import type { PlannedSession } from "@/types/database";

const TZID = "America/Bogota";
const ICS_TOKEN_REGEX = /^[a-f0-9]{48,128}$/i;

function escapeText(v: string): string {
  return v
    .replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/g, "")
    .replace(/\\/g, "\\\\")
    .replace(/\r?\n/g, "\\n")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,");
}

function safeTokenEquals(a: string, b: string): boolean {
  const bufA = Buffer.from(a.toLowerCase(), "utf8");
  const bufB = Buffer.from(b.toLowerCase(), "utf8");
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

/** Plegado de líneas RFC 5545 a 75 octetos (aprox. por caracteres). */
function fold(line: string): string {
  const parts: string[] = [];
  let rest = line;
  let limit = 75;
  while (Buffer.byteLength(rest) > limit) {
    let cut = limit;
    while (Buffer.byteLength(rest.slice(0, cut)) > limit) cut--;
    parts.push(rest.slice(0, cut));
    rest = rest.slice(cut);
    limit = 74; // espacio inicial de continuación
  }
  parts.push(rest);
  return parts.join("\r\n ");
}

function compactDate(iso: string): string {
  return iso.replace(/-/g, "");
}

function localDateTime(iso: string, time: string, addMinutes = 0): string {
  const [h, m] = time.split(":").map(Number);
  const total = h * 60 + m + addMinutes;
  const dayOffset = Math.floor(total / 1440);
  const mins = ((total % 1440) + 1440) % 1440;
  const date = dayOffset
    ? toISODate(addDays(parseISODate(iso), dayOffset))
    : iso;
  const hh = String(Math.floor(mins / 60)).padStart(2, "0");
  const mm = String(mins % 60).padStart(2, "0");
  return `${compactDate(date)}T${hh}${mm}00`;
}

function utcStamp(d: Date): string {
  return d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

function formatEndTime(time: string, addMinutes: number): { endDateOffset: number; endTime: string } {
  const [h, m] = time.split(":").map(Number);
  const total = h * 60 + m + addMinutes;
  const dayOffset = Math.floor(total / 1440);
  const mins = ((total % 1440) + 1440) % 1440;
  const hh = String(Math.floor(mins / 60)).padStart(2, "0");
  const mm = String(mins % 60).padStart(2, "0");
  return { endDateOffset: dayOffset, endTime: `${hh}:${mm}` };
}

function buildCalendar(sessions: PlannedSession[]): string {
  const stamp = utcStamp(new Date());
  const lines: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//5150 Tracker//Calendario//ES",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "X-WR-CALNAME:5150 Tracker · Horario Maestro",
    `X-WR-TIMEZONE:${TZID}`,
    "BEGIN:VTIMEZONE",
    `TZID:${TZID}`,
    "BEGIN:STANDARD",
    "DTSTART:19700101T000000",
    "TZOFFSETFROM:-0500",
    "TZOFFSETTO:-0500",
    "TZNAME:-05",
    "END:STANDARD",
    "END:VTIMEZONE",
  ];

  for (const s of sessions) {
    const disc = DISCIPLINE_CONFIG[s.discipline];
    const status = SESSION_STATUS_CONFIG[s.status];
    const time = s.scheduled_time ? s.scheduled_time.slice(0, 5) : null;
    const dur = s.target_duration_min && s.target_duration_min > 0 ? s.target_duration_min : 60;
    const endTimeInfo = time ? formatEndTime(time, dur) : null;
    const timeRangeLabel = time && endTimeInfo ? `${time} – ${endTimeInfo.endTime}` : time;
    const summaryText = time ? s.title : `${disc.label}: ${s.title}`;
    const descParts = [
      s.notes ? `Detalle / Rutina:\n${s.notes}` : "",
      `Categoría: ${disc.label}`,
      timeRangeLabel ? `Horario: ${timeRangeLabel} (${TZID})` : "",
      s.target_duration_min ? `Duración: ${s.target_duration_min} min` : "",
      s.target_distance_km
        ? `Distancia objetivo: ${Number(s.target_distance_km).toFixed(2)} km`
        : "",
      s.target_rpe ? `RPE objetivo: ${s.target_rpe}/10` : "",
      `Estado: ${status.label}`,
    ].filter(Boolean);

    lines.push("BEGIN:VEVENT");
    lines.push(`UID:${escapeText(s.id)}@5150-tracker`);
    lines.push(`DTSTAMP:${stamp}`);
    lines.push(`SUMMARY:${escapeText(summaryText)}`);
    lines.push(`CATEGORIES:${escapeText(disc.label)}`);
    lines.push(`DESCRIPTION:${escapeText(descParts.join("\n"))}`);

    if (time) {
      lines.push(`DTSTART;TZID=${TZID}:${localDateTime(s.scheduled_date, time)}`);
      lines.push(`DTEND;TZID=${TZID}:${localDateTime(s.scheduled_date, time, dur)}`);
    } else {
      lines.push(`DTSTART;VALUE=DATE:${compactDate(s.scheduled_date)}`);
      lines.push(
        `DTEND;VALUE=DATE:${compactDate(toISODate(addDays(parseISODate(s.scheduled_date), 1)))}`
      );
    }
    lines.push("END:VEVENT");
  }

  lines.push("END:VCALENDAR");
  return lines.map(fold).join("\r\n") + "\r\n";
}

const SECURITY_HEADERS = {
  "X-Content-Type-Options": "nosniff",
  "Cache-Control": "no-store, no-cache, must-revalidate, private",
  "Referrer-Policy": "no-referrer",
  "X-Frame-Options": "DENY",
};

export async function GET(request: Request) {
  await connection();

  const token = new URL(request.url).searchParams.get("token")?.trim() ?? "";
  if (!ICS_TOKEN_REGEX.test(token)) {
    return new Response("No autorizado", {
      status: 401,
      headers: SECURITY_HEADERS,
    });
  }

  try {
    const connRows = await sql<{ user_id: string; ics_token: string | null }[]>`
      select user_id, config->>'ics_token' as ics_token
      from public.integration_connections
      where provider = 'calendar_ics'
        and config->>'ics_token' = ${token}
      limit 1
    `;
    const conn = connRows[0];
    if (!conn?.ics_token || !safeTokenEquals(conn.ics_token, token)) {
      return new Response("No autorizado", {
        status: 401,
        headers: SECURITY_HEADERS,
      });
    }

    const from = toISODate(addDays(parseISODate(getTodayISO()), -30));
    const sessions = await sql<PlannedSession[]>`
      select *
      from public.planned_sessions
      where user_id = ${conn.user_id}
        and scheduled_date >= ${from}
      order by scheduled_date asc, scheduled_time asc nulls last
      limit 500
    `;

    return new Response(buildCalendar(sessions), {
      headers: {
        ...SECURITY_HEADERS,
        "Content-Type": "text/calendar; charset=utf-8",
        "Content-Disposition": 'inline; filename="5150-tracker.ics"',
      },
    });
  } catch (err) {
    sanitizeServerError("api/calendar/ics", err, "Error al leer el calendario");
    return new Response("Error al leer el calendario", {
      status: 500,
      headers: SECURITY_HEADERS,
    });
  }
}

