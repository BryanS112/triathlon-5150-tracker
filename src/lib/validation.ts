const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const TIME_24H_REGEX = /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/;
const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Verifica que una cadena tenga formato YYYY-MM-DD y corresponda a una fecha real del calendario.
 */
export function isValidISODate(value: unknown): value is string {
  if (typeof value !== "string" || !ISO_DATE_REGEX.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  if (y < 2000 || y > 2100) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

/**
 * Verifica formato de hora 24h válido (HH:MM o HH:MM:SS).
 */
export function isValidTimeHHMM(value: unknown): value is string {
  return typeof value === "string" && TIME_24H_REGEX.test(value.trim());
}

/**
 * Verifica que un identificador tenga formato UUID válido antes de consultar PostgreSQL.
 */
export function isValidUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_REGEX.test(value.trim());
}

/**
 * Valida un número opcional dentro de un rango [min, max].
 */
export function validateOptionalNumber(
  value: number | null | undefined,
  label: string,
  opts: { min: number; max: number; integer?: boolean; decimals?: number }
): { ok: true; value: number | null } | { ok: false; error: string } {
  if (value === null || value === undefined) {
    return { ok: true, value: null };
  }
  const num = Number(value);
  if (!Number.isFinite(num) || num < opts.min || num > opts.max) {
    return {
      ok: false,
      error: `${label} debe estar entre ${opts.min} y ${opts.max}.`,
    };
  }
  if (opts.integer) {
    const rounded = Math.round(num);
    if (Math.abs(num - rounded) > 1e-6) {
      return {
        ok: false,
        error: `${label} debe ser un número entero entre ${opts.min} y ${opts.max}.`,
      };
    }
    return { ok: true, value: rounded };
  }
  const factor = 10 ** (opts.decimals ?? 2);
  return { ok: true, value: Math.round(num * factor) / factor };
}

/**
 * Registra el error de forma segura en el servidor (sin exponer credenciales, tokens ni SQL crudo)
 * y devuelve un mensaje limpio para el usuario.
 */
export function sanitizeServerError(
  scope: string,
  err: unknown,
  userMessage: string
): string {
  const code =
    typeof err === "object" && err !== null && "code" in err
      ? String((err as { code?: unknown }).code)
      : err instanceof Error
        ? err.name
        : "UnknownError";
  console.error(`[${scope}] Error controlado (${code})`);
  return userMessage;
}
