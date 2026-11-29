import { parseISODate } from "@/lib/date-utils";
import type { DailyWellness } from "@/types/database";

export interface RecoverySummary {
  score: number | null;
  label: "ÓPTIMA" | "MODERADA" | "BAJA" | "SIN CHECK-IN";
  subtitle: string;
  isOptimal: boolean;
  hasCheckIn: boolean;
}

const MONTHS_CAP_ES = [
  "Enero",
  "Febrero",
  "Marzo",
  "Abril",
  "Mayo",
  "Junio",
  "Julio",
  "Agosto",
  "Septiembre",
  "Octubre",
  "Noviembre",
  "Diciembre",
];

const WEEKDAYS_CAP_ES = [
  "Lunes",
  "Martes",
  "Miércoles",
  "Jueves",
  "Viernes",
  "Sábado",
  "Domingo",
];

/**
 * Formatea YYYY-MM-DD como "Lunes, 14 de Abril" (en español).
 */
export function formatLongDateES(iso: string): string {
  const d = parseISODate(iso);
  const weekdayIdx = d.getDay() === 0 ? 6 : d.getDay() - 1;
  return `${WEEKDAYS_CAP_ES[weekdayIdx]}, ${d.getDate()} de ${MONTHS_CAP_ES[d.getMonth()]}`;
}

/**
 * Devuelve el saludo según la hora actual en Colombia (America/Bogota).
 */
export function getGreetingES(timeZone = "America/Bogota"): string {
  const hourStr = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hour: "numeric",
    hour12: false,
  }).format(new Date());
  const hour = Number.parseInt(hourStr, 10);
  if (Number.isNaN(hour)) return "Buenas tardes";
  if (hour < 12) return "Buenos días";
  if (hour < 19) return "Buenas tardes";
  return "Buenas noches";
}

/**
 * Calcula un puntaje fisiológico de recuperación (0–100) a partir del último registro de bienestar.
 * - `fatigue` y `soreness` se evalúan en su escala real 1–10 (1 = mejor estado, 10 = máxima fatiga/dolor).
 * - Si no existe ningún check-in previo, devuelve `score: null` y estado neutro `"Sin check-in"`.
 */
export function computeRecoverySummary(
  wellness: DailyWellness | null
): RecoverySummary {
  if (!wellness) {
    return {
      score: null,
      label: "SIN CHECK-IN",
      subtitle: "Sin check-in",
      isOptimal: false,
      hasCheckIn: false,
    };
  }

  // Ponderación: sueño (horas 30 pts & calidad 25 pts), fatiga 1-10 (20 pts), dolor muscular 1-10 (15 pts) y tobillo (10 pts)
  const sleepHours =
    wellness.sleep_hours !== null && wellness.sleep_hours !== undefined
      ? Number(wellness.sleep_hours)
      : 7.5;
  const sleepHoursPts = Math.min(30, Math.max(0, (sleepHours / 8) * 30));

  const sleepQuality = wellness.sleep_quality ?? 3; // 1-5
  const sleepQualityPts =
    (Math.min(5, Math.max(1, sleepQuality)) / 5) * 25;

  const fatigue = wellness.fatigue ?? 5; // 1-10 (1 = fresco -> 20 pts, 10 = agotado -> 0 pts)
  const clampedFatigue = Math.min(10, Math.max(1, fatigue));
  const fatiguePts = ((10 - clampedFatigue) / 9) * 20;

  const soreness = wellness.soreness ?? 5; // 1-10 (1 = ninguno -> 15 pts, 10 = severo -> 0 pts)
  const clampedSoreness = Math.min(10, Math.max(1, soreness));
  const sorenessPts = ((10 - clampedSoreness) / 9) * 15;

  const anklePts =
    wellness.ankle_status === "green"
      ? 10
      : wellness.ankle_status === "yellow"
        ? 5
        : 0;

  const score = Math.round(
    Math.min(
      100,
      Math.max(
        0,
        sleepHoursPts + sleepQualityPts + fatiguePts + sorenessPts + anklePts
      )
    )
  );

  if (score >= 78) {
    return {
      score,
      label: "ÓPTIMA",
      subtitle: "Nivel Óptimo",
      isOptimal: true,
      hasCheckIn: true,
    };
  }
  if (score >= 58) {
    return {
      score,
      label: "MODERADA",
      subtitle: "Carga Controlada",
      isOptimal: false,
      hasCheckIn: true,
    };
  }
  return {
    score,
    label: "BAJA",
    subtitle: "Priorizar Descanso",
    isOptimal: false,
    hasCheckIn: true,
  };
}
