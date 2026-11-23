import { connection } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getTodayISO } from "@/lib/today";
import { addDays, parseISODate, toISODate } from "@/lib/date-utils";
import { DISCIPLINE_CONFIG, SESSION_STATUS_CONFIG } from "@/lib/constants";
import type { PlannedSession } from "@/types/database";

const TZID = "America/Bogota";

function escapeText(v: string): string {
  return v
    .replace(/\\/g, "\\\\")
    .replace(/\r?\n/g, "\\n")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,");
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

function buildCalendar(sessions: PlannedSession[]): string {
  const stamp = utcStamp(new Date());
  const lines: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//5150 Tracker//Calendario//ES",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "X-WR-CALNAME:5150 Tracker",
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
    const descParts = [
      `Disciplina: ${disc.label}`,
      `Estado: ${status.label}`,
      s.target_distance_km ? `Distancia objetivo: ${s.target_distance_km} km` : "",
      s.target_rpe ? `RPE objetivo: ${s.target_rpe}` : "",
      s.notes ?? "",
    ].filter(Boolean);

    lines.push("BEGIN:VEVENT");
    lines.push(`UID:${s.id}@5150-tracker`);
    lines.push(`DTSTAMP:${stamp}`);
    lines.push(`SUMMARY:${escapeText(`${disc.label}: ${s.title}`)}`);
    lines.push(`DESCRIPTION:${escapeText(descParts.join("\n"))}`);

    if (s.scheduled_time) {
      const time = s.scheduled_time.slice(0, 5);
      const dur = s.target_duration_min && s.target_duration_min > 0 ? s.target_duration_min : 60;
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

export async function GET(request: Request) {
  await connection();

  const token = new URL(request.url).searchParams.get("token");
  if (!token || !/^[a-f0-9]{32,128}$/i.test(token)) {
    return new Response("Token inválido", { status: 401 });
  }

  const admin = createAdminClient();
  if (!admin) {
    return new Response("Servicio no configurado", { status: 503 });
  }

  const { data: conn } = await admin
    .from("integration_connections")
    .select("user_id")
    .eq("provider", "calendar_ics")
    .eq("config->>ics_token", token)
    .maybeSingle();

  if (!conn) return new Response("Token inválido", { status: 401 });

  const from = toISODate(addDays(parseISODate(getTodayISO()), -30));
  const { data: sessions, error } = await admin
    .from("planned_sessions")
    .select("*")
    .eq("user_id", conn.user_id)
    .gte("scheduled_date", from)
    .order("scheduled_date", { ascending: true });

  if (error) return new Response("Error al leer el calendario", { status: 500 });

  return new Response(buildCalendar((sessions as PlannedSession[]) ?? []), {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'inline; filename="5150-tracker.ics"',
      "Cache-Control": "no-store",
    },
  });
}
