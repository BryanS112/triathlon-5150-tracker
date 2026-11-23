/**
 * Devuelve la fecha de hoy (YYYY-MM-DD) en la zona horaria de Colombia,
 * independientemente de la zona horaria del servidor.
 */
export function getTodayISO(timeZone = "America/Bogota"): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}
