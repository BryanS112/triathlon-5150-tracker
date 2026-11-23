const MONTHS_ES = [
  "enero",
  "febrero",
  "marzo",
  "abril",
  "mayo",
  "junio",
  "julio",
  "agosto",
  "septiembre",
  "octubre",
  "noviembre",
  "diciembre",
];

const MONTHS_SHORT_ES = [
  "ene",
  "feb",
  "mar",
  "abr",
  "may",
  "jun",
  "jul",
  "ago",
  "sep",
  "oct",
  "nov",
  "dic",
];

const WEEKDAYS_SHORT_ES = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];
const WEEKDAYS_FULL_ES = [
  "Lunes",
  "Martes",
  "Miércoles",
  "Jueves",
  "Viernes",
  "Sábado",
  "Domingo",
];

/**
 * Convierte un Date local a formato YYYY-MM-DD sin desplazamientos UTC.
 */
export function toISODate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Parsea YYYY-MM-DD como fecha local al mediodía para evitar problemas de DST.
 */
export function parseISODate(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0, 0);
}

export function addDays(date: Date, days: number): Date {
  const next = new Date(date.getFullYear(), date.getMonth(), date.getDate() + days, 12, 0, 0, 0);
  return next;
}

export function addMonths(date: Date, months: number): Date {
  return new Date(date.getFullYear(), date.getMonth() + months, 1, 12, 0, 0, 0);
}

/**
 * Retorna el lunes de la semana a la que pertenece `date`.
 */
export function getStartOfWeek(date: Date): Date {
  const day = date.getDay(); // 0 = Dom, 1 = Lun, ..., 6 = Sáb
  const diff = day === 0 ? -6 : 1 - day;
  return addDays(date, diff);
}

/**
 * Retorna los 7 días (Lunes a Domingo) de la semana de `date`.
 */
export function getWeekDays(date: Date): Date[] {
  const monday = getStartOfWeek(date);
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
}

/**
 * Retorna la grilla mensual completa (múltiplo de 7, comenzando en Lunes).
 */
export function getMonthGridDays(date: Date): Date[] {
  const firstOfMonth = new Date(date.getFullYear(), date.getMonth(), 1, 12, 0, 0, 0);
  const lastOfMonth = new Date(date.getFullYear(), date.getMonth() + 1, 0, 12, 0, 0, 0);

  const gridStart = getStartOfWeek(firstOfMonth);
  const lastDayOfWeek = lastOfMonth.getDay(); // 0 = Dom
  const trailingDays = lastDayOfWeek === 0 ? 0 : 7 - lastDayOfWeek;
  const gridEnd = addDays(lastOfMonth, trailingDays);

  const days: Date[] = [];
  let cursor = gridStart;
  while (cursor <= gridEnd) {
    days.push(cursor);
    cursor = addDays(cursor, 1);
  }
  return days;
}

export function getWeekdayShort(date: Date): string {
  const idx = date.getDay() === 0 ? 6 : date.getDay() - 1;
  return WEEKDAYS_SHORT_ES[idx];
}

export function getWeekdayFull(date: Date): string {
  const idx = date.getDay() === 0 ? 6 : date.getDay() - 1;
  return WEEKDAYS_FULL_ES[idx];
}

export function getWeekHeaderLabel(weekDays: Date[]): string {
  const first = weekDays[0];
  const last = weekDays[6];
  if (first.getMonth() === last.getMonth()) {
    return `${first.getDate()} – ${last.getDate()} ${MONTHS_SHORT_ES[first.getMonth()]} ${first.getFullYear()}`;
  }
  if (first.getFullYear() === last.getFullYear()) {
    return `${first.getDate()} ${MONTHS_SHORT_ES[first.getMonth()]} – ${last.getDate()} ${MONTHS_SHORT_ES[last.getMonth()]} ${first.getFullYear()}`;
  }
  return `${first.getDate()} ${MONTHS_SHORT_ES[first.getMonth()]} ${first.getFullYear()} – ${last.getDate()} ${MONTHS_SHORT_ES[last.getMonth()]} ${last.getFullYear()}`;
}

export function getMonthHeaderLabel(date: Date): string {
  const month = MONTHS_ES[date.getMonth()];
  return `${month.charAt(0).toUpperCase()}${month.slice(1)} ${date.getFullYear()}`;
}

export function formatShortDateES(iso: string): string {
  const d = parseISODate(iso);
  return `${d.getDate()} ${MONTHS_SHORT_ES[d.getMonth()]} ${d.getFullYear()}`;
}

/**
 * Convierte "06:30:00" o "18:15" a "6:30 AM" / "6:15 PM".
 */
export function formatTimeAMPM(time: string | null): string | null {
  if (!time) return null;
  const parts = time.split(":");
  const hours = Number(parts[0]);
  const minutes = Number(parts[1] ?? 0);
  if (Number.isNaN(hours) || Number.isNaN(minutes)) return null;
  const period = hours >= 12 ? "PM" : "AM";
  const displayHour = hours % 12 === 0 ? 12 : hours % 12;
  return `${displayHour}:${String(minutes).padStart(2, "0")} ${period}`;
}

/**
 * Normaliza "HH:MM:SS" a "HH:MM" para inputs type="time".
 */
export function toTimeInputValue(time: string | null): string {
  if (!time) return "";
  return time.slice(0, 5);
}

export { WEEKDAYS_SHORT_ES };
