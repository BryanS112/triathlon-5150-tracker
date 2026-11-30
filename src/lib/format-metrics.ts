/**
 * Utilidades compartidas de parseo y formateo para ritmo (Strava M:SS),
 * distancia con 2 decimales exactos (0.00 km) y duración con segundos.
 */

export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/**
 * Normaliza entradas numéricas decimales aceptando tanto coma como punto ("5,25" -> 5.25).
 */
export function parseDecimalInput(raw: string): number | null {
  const normalized = raw.trim().replace(",", ".");
  if (normalized === "") return null;
  const parsed = Number(normalized);
  if (!Number.isFinite(parsed)) return null;
  return parsed;
}

/**
 * Formatea una distancia en kilómetros siempre con 2 decimales exactos (ej. "5.20 km").
 */
export function formatDistanceKm(km: number | null | undefined): string {
  const value = Number(km ?? 0);
  if (!Number.isFinite(value)) return "0.00 km";
  return `${value.toFixed(2)} km`;
}

/**
 * Formatea un ritmo en segundos por unidad a formato Strava "M:SS /km" o "M:SS /100m".
 */
export function formatPaceFromSeconds(
  secPerUnit: number | null | undefined,
  unit: "/km" | "/100m" | "" = "/km"
): string | null {
  if (secPerUnit == null || !Number.isFinite(secPerUnit) || secPerUnit <= 0) {
    return null;
  }
  const totalSec = Math.round(secPerUnit);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  const base = `${mins}:${String(secs).padStart(2, "0")}`;
  return unit ? `${base} ${unit}` : base;
}

/**
 * Parsea un ritmo en formato "mm:ss" (ej. "5:25", validando segundos 00..59)
 * y devuelve el total de segundos enteros (ej. 325).
 */
export function parsePaceInput(
  raw: string
): { ok: true; value: number | null } | { ok: false; error: string } {
  const trimmed = raw.trim();
  if (trimmed === "") {
    return { ok: true, value: null };
  }

  const match = trimmed.match(/^(\d{1,2}):(\d{2})$/);
  if (!match) {
    return {
      ok: false,
      error:
        "Ingresa el ritmo en formato mm:ss (ej. 5:25), con segundos entre 00 y 59.",
    };
  }

  const mins = Number.parseInt(match[1], 10);
  const secs = Number.parseInt(match[2], 10);
  if (
    !Number.isInteger(mins) ||
    !Number.isInteger(secs) ||
    mins < 0 ||
    mins > 59 ||
    secs < 0 ||
    secs > 59
  ) {
    return {
      ok: false,
      error: "Los segundos del ritmo deben estar entre 00 y 59 (ej. 5:25).",
    };
  }

  const total = mins * 60 + secs;
  if (total <= 0) {
    return {
      ok: false,
      error: "El ritmo debe ser mayor a 0:00.",
    };
  }

  return { ok: true, value: total };
}

/**
 * Formatea una duración individual incluyendo segundos cuando existen
 * (ej. "28:35", "1h 05:20" o "45 min").
 */
export function formatDurationWithSeconds(
  durationMin: number,
  durationSec?: number | null
): string {
  const safeMin = Math.max(0, Math.floor(durationMin));
  const safeSec =
    durationSec != null && Number.isFinite(durationSec)
      ? Math.max(0, Math.min(59, Math.round(durationSec)))
      : 0;

  if (safeSec > 0) {
    if (safeMin >= 60) {
      const h = Math.floor(safeMin / 60);
      const m = safeMin % 60;
      return `${h}h ${String(m).padStart(2, "0")}:${String(safeSec).padStart(2, "0")}`;
    }
    return `${safeMin}:${String(safeSec).padStart(2, "0")}`;
  }

  return `${safeMin} min`;
}
