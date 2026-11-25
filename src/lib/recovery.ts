import { parseISODate } from "@/lib/date-utils";
import type { DailyWellness } from "@/types/database";

export interface RecoverySummary {
  score: number;
  label: "ÓPTIMA" | "MODERADA" | "BAJA";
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
 */
export function computeRecoverySummary(
  wellness: DailyWellness | null
): RecoverySummary {
  if (!wellness) {
    return {
      score: 92,
      label: "ÓPTIMA",
      subtitle: "Nivel Óptimo · Base",
      isOptimal: true,
      hasCheckIn: false,
    };
  }

  // Ponderación: sueño (horas & calidad), baja fatiga, bajo dolor muscular y semáforo de tobillo
  const sleepHours = wellness.sleep_hours ?? 7.5;
  const sleepHoursPts = Math.min(30, Math.max(10, (sleepHours / 8) * 30));

  const sleepQuality = wellness.sleep_quality ?? 4; // 1-5
  const sleepQualityPts = (sleepQuality / 5) * 25;

  const fatigue = wellness.fatigue ?? 2; // 1-5 (menor es mejor)
  const fatiguePts = ((6 - Math.min(5, Math.max(1, fatigue))) / 5) * 20;

  const soreness = wellness.soreness ?? 2; // 1-5 (menor es mejor)
  const sorenessPts = ((6 - Math.min(5, Math.max(1, soreness))) / 5) * 15;

  const anklePts =
    wellness.ankle_status === "green"
      ? 10
      : wellness.ankle_status === "yellow"
        ? 5
        : 0;

  const score = Math.round(
    Math.min(
      99,
      Math.max(35, sleepHoursPts + sleepQualityPts + fatiguePts + sorenessPts + anklePts)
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
