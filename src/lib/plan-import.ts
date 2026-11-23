import { DISCIPLINE_LIST } from "@/lib/constants";
import type { Discipline } from "@/types/database";

export interface ImportedSession {
  scheduled_date: string;
  scheduled_time: string | null;
  discipline: Discipline;
  title: string;
  target_duration_min: number | null;
  target_distance_km: number | null;
  target_rpe: number | null;
  notes: string | null;
}

export type PlanValidation =
  | { ok: true; sessions: ImportedSession[] }
  | { ok: false; errors: string[] };

const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const TIME_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;
const MAX_SESSIONS = 100;

function isRealDate(iso: string): boolean {
  if (!ISO_DATE_REGEX.test(iso)) return false;
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d
  );
}

function optionalNumber(
  raw: unknown,
  label: string,
  prefix: string,
  errors: string[],
  opts: { min: number; max?: number; integer?: boolean }
): number | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw !== "number" || !Number.isFinite(raw)) {
    errors.push(`${prefix}: "${label}" debe ser un número o null.`);
    return null;
  }
  if (raw < opts.min || (opts.max !== undefined && raw > opts.max)) {
    errors.push(
      `${prefix}: "${label}" debe ser ${opts.max !== undefined ? `entre ${opts.min} y ${opts.max}` : `mayor o igual a ${opts.min}`}.`
    );
    return null;
  }
  if (opts.integer && !Number.isInteger(raw)) {
    errors.push(`${prefix}: "${label}" debe ser un número entero.`);
    return null;
  }
  return raw;
}

/** Validación estricta del JSON del Coach IA. Se usa en cliente (vista previa) y servidor. */
export function validatePlanJson(input: unknown): PlanValidation {
  const errors: string[] = [];

  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    return { ok: false, errors: ['El JSON debe ser un objeto con la clave "sessions".'] };
  }
  const rawSessions = (input as { sessions?: unknown }).sessions;
  if (!Array.isArray(rawSessions)) {
    return { ok: false, errors: ['Falta la clave "sessions" o no es una lista.'] };
  }
  if (rawSessions.length === 0) {
    return { ok: false, errors: ['La lista "sessions" está vacía.'] };
  }
  if (rawSessions.length > MAX_SESSIONS) {
    return { ok: false, errors: [`Máximo ${MAX_SESSIONS} sesiones por importación.`] };
  }

  const sessions: ImportedSession[] = [];

  rawSessions.forEach((raw, idx) => {
    const prefix = `Sesión ${idx + 1}`;
    if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
      errors.push(`${prefix}: debe ser un objeto.`);
      return;
    }
    const r = raw as Record<string, unknown>;
    const before = errors.length;

    const date = r.scheduled_date;
    if (typeof date !== "string" || !isRealDate(date)) {
      errors.push(`${prefix}: "scheduled_date" debe tener formato YYYY-MM-DD válido.`);
    }

    let time: string | null = null;
    if (r.scheduled_time !== null && r.scheduled_time !== undefined) {
      if (typeof r.scheduled_time !== "string" || !TIME_REGEX.test(r.scheduled_time)) {
        errors.push(`${prefix}: "scheduled_time" debe ser HH:MM o null.`);
      } else {
        time = r.scheduled_time;
      }
    }

    const disc = r.discipline;
    if (typeof disc !== "string" || !(DISCIPLINE_LIST as string[]).includes(disc)) {
      errors.push(
        `${prefix}: "discipline" debe ser una de: ${DISCIPLINE_LIST.join(", ")}.`
      );
    }

    const title = typeof r.title === "string" ? r.title.trim() : "";
    if (!title) errors.push(`${prefix}: "title" es obligatorio.`);
    else if (title.length > 140) errors.push(`${prefix}: "title" supera 140 caracteres.`);

    const duration = optionalNumber(r.target_duration_min, "target_duration_min", prefix, errors, { min: 0, integer: true });
    const distance = optionalNumber(r.target_distance_km, "target_distance_km", prefix, errors, { min: 0 });
    const rpe = optionalNumber(r.target_rpe, "target_rpe", prefix, errors, { min: 1, max: 10, integer: true });

    let notes: string | null = null;
    if (r.notes !== null && r.notes !== undefined) {
      if (typeof r.notes !== "string") errors.push(`${prefix}: "notes" debe ser texto o null.`);
      else notes = r.notes.trim() || null;
    }

    if (errors.length === before) {
      sessions.push({
        scheduled_date: date as string,
        scheduled_time: time,
        discipline: disc as Discipline,
        title,
        target_duration_min: duration,
        target_distance_km: distance,
        target_rpe: rpe,
        notes,
      });
    }
  });

  return errors.length > 0 ? { ok: false, errors } : { ok: true, sessions };
}

export function parsePlanText(text: string): PlanValidation {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, errors: ["El texto no es un JSON válido. Revisa comas y comillas."] };
  }
  return validatePlanJson(parsed);
}

export const PLAN_JSON_EXAMPLE = `{
  "sessions": [
    {
      "scheduled_date": "2026-11-30",
      "scheduled_time": "06:00",
      "discipline": "run",
      "title": "Trote suave Z2",
      "target_duration_min": 45,
      "target_distance_km": null,
      "target_rpe": 4,
      "notes": "Superficie blanda, vigilar tobillos"
    },
    {
      "scheduled_date": "2026-12-01",
      "scheduled_time": null,
      "discipline": "rest",
      "title": "Descanso",
      "target_duration_min": null,
      "target_distance_km": null,
      "target_rpe": null,
      "notes": null
    }
  ]
}`;
