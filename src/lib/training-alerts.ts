import { addDays, parseISODate, toISODate } from "@/lib/date-utils";
import type { CompletedActivity, DailyWellness } from "@/types/database";

export type AlertSeverity = "critical" | "warning" | "info";

export interface TrainingAlert {
  id: "ankle-red" | "ankle-yellow" | "load-spike" | "recovery";
  severity: AlertSeverity;
  title: string;
  message: string;
}

export interface TrainingAlertsResult {
  alerts: TrainingAlert[];
  /** true si existen datos suficientes para evaluar (al menos un registro real). */
  hasData: boolean;
}

const avg = (values: number[]): number =>
  values.reduce((a, b) => a + b, 0) / values.length;

/**
 * Reglas conservadoras basadas SOLO en datos reales.
 * @param wellnessDesc registros de bienestar ordenados del más reciente al más antiguo
 */
export function computeTrainingAlerts(
  activities: CompletedActivity[],
  wellnessDesc: DailyWellness[],
  todayISO: string
): TrainingAlertsResult {
  const alerts: TrainingAlert[] = [];
  const today = parseISODate(todayISO);
  const hasData = activities.length > 0 || wellnessDesc.length > 0;

  // ---- Tobillos ----
  const latest = wellnessDesc[0];
  const sevenDaysAgo = toISODate(addDays(today, -6));
  const last7 = wellnessDesc.filter((w) => w.log_date >= sevenDaysAgo);
  const yellowOrRed7d = last7.filter(
    (w) => w.ankle_status === "yellow" || w.ankle_status === "red"
  ).length;

  if (latest?.ankle_status === "red") {
    alerts.push({
      id: "ankle-red",
      severity: "critical",
      title: "Tobillos en Rojo",
      message:
        "Pausa el impacto (carrera y saltos) y prioriza la recuperación. Considera una evaluación profesional si el dolor persiste.",
    });
  } else if (latest?.ankle_status === "yellow" || yellowOrRed7d >= 2) {
    alerts.push({
      id: "ankle-yellow",
      severity: "warning",
      title: "Tobillos en Amarillo",
      message:
        "Controla el impacto y no subas el volumen de carrera hasta que el semáforo vuelva a Verde.",
    });
  }

  // ---- Incremento rápido de carga sRPE ----
  const parents = activities.filter((a) => a.parent_brick_id === null);
  if (parents.length > 0) {
    const earliest = parents.reduce(
      (min, a) => (a.activity_date < min ? a.activity_date : min),
      parents[0].activity_date
    );
    const historyDays = Math.round(
      (today.getTime() - parseISODate(earliest).getTime()) / 86_400_000
    );

    if (historyDays >= 14) {
      const from7 = toISODate(addDays(today, -6));
      const from28 = toISODate(addDays(today, -27));
      let acute = 0;
      let chronic28 = 0;
      for (const a of parents) {
        if (a.activity_date > todayISO) continue;
        const load = a.session_load ?? 0;
        if (a.activity_date >= from28) chronic28 += load;
        if (a.activity_date >= from7) acute += load;
      }
      const chronicWeekly = chronic28 / 4;
      if (chronicWeekly > 0 && acute / chronicWeekly > 1.35) {
        alerts.push({
          id: "load-spike",
          severity: "warning",
          title: "Aumento brusco de carga",
          message: `Tu carga estimada (sRPE) de 7 días es ${(acute / chronicWeekly).toFixed(2)}× tu promedio semanal de 28 días. Evita sumar intensidad o volumen adicional.`,
        });
      }
    }
  }

  // ---- Recuperación comprometida ----
  const last3 = wellnessDesc.slice(0, 3);
  const sleeps = last3
    .map((w) => (w.sleep_hours !== null ? Number(w.sleep_hours) : null))
    .filter((v): v is number => v !== null);
  const fatigues = last3
    .map((w) => w.fatigue)
    .filter((v): v is number => v !== null);

  const lowSleep = sleeps.length > 0 && avg(sleeps) < 6.5;
  const highFatigue = fatigues.length > 0 && avg(fatigues) >= 7;
  if (lowSleep || highFatigue) {
    const parts: string[] = [];
    if (lowSleep) parts.push(`sueño promedio ${avg(sleeps).toFixed(1)} h`);
    if (highFatigue) parts.push(`fatiga promedio ${avg(fatigues).toFixed(1)}/10`);
    alerts.push({
      id: "recovery",
      severity: "warning",
      title: "Recuperación comprometida",
      message: `Últimos registros: ${parts.join(" y ")}. Prioriza descanso y sueño antes de aumentar la carga.`,
    });
  }

  return { alerts, hasData };
}
