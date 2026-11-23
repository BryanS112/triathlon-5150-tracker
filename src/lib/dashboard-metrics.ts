import {
  addDays,
  getStartOfWeek,
  parseISODate,
  toISODate,
} from "@/lib/date-utils";
import type { CompletedActivity, PlannedSession } from "@/types/database";

export interface LoadTrendPoint {
  date: string;
  label: string;
  daily: number;
  acute: number;
  chronic: number;
}

export interface WeeklyVolumePoint {
  label: string;
  run: number;
  bike: number;
  swim: number;
  gym: number;
  brick: number;
}

export interface WeekKpis {
  plannedCount: number;
  completedCount: number;
  compliancePct: number | null;
  totalMinutes: number;
  runKm: number;
  bikeKm: number;
  swimM: number;
  gymSessions: number;
  acuteLoad7d: number;
  chronicLoadWeeklyAvg: number;
  acuteChronicRatio: number | null;
}

export interface DashboardMetrics {
  loadTrend: LoadTrendPoint[];
  weeklyVolume: WeeklyVolumePoint[];
  week: WeekKpis;
  hasAnyActivity: boolean;
}

const MONTHS_SHORT = [
  "ene", "feb", "mar", "abr", "may", "jun",
  "jul", "ago", "sep", "oct", "nov", "dic",
];

const round1 = (n: number) => Math.round(n * 10) / 10;

/**
 * Calcula todas las métricas del Dashboard exclusivamente a partir de registros reales.
 * - Los totales de tiempo y carga usan solo actividades "padre" (parent_brick_id nulo),
 *   evitando doble conteo con los segmentos de un Brick.
 * - Los volúmenes por disciplina usan actividades no-brick (incluye segmentos de Brick).
 * - La carga usa session_load (RPE × minutos) leída desde la base de datos: sRPE estimada.
 */
export function buildDashboardMetrics(
  activities: CompletedActivity[],
  plannedThisWeek: PlannedSession[],
  todayISO: string
): DashboardMetrics {
  const today = parseISODate(todayISO);
  const weekStart = getStartOfWeek(today);
  const weekStartISO = toISODate(weekStart);
  const weekEndISO = toISODate(addDays(weekStart, 6));

  const parents = activities.filter((a) => a.parent_brick_id === null);

  // ---- Carga diaria (sRPE) ----
  const dailyLoad = new Map<string, number>();
  for (const a of parents) {
    dailyLoad.set(
      a.activity_date,
      (dailyLoad.get(a.activity_date) ?? 0) + (a.session_load ?? 0)
    );
  }

  const loadOn = (offsetFromToday: number) =>
    dailyLoad.get(toISODate(addDays(today, offsetFromToday))) ?? 0;

  const rollingSum = (endOffset: number, windowDays: number) => {
    let sum = 0;
    for (let i = 0; i < windowDays; i++) sum += loadOn(endOffset - i);
    return sum;
  };

  const loadTrend: LoadTrendPoint[] = [];
  for (let i = 27; i >= 0; i--) {
    const offset = -i;
    const d = addDays(today, offset);
    loadTrend.push({
      date: toISODate(d),
      label: `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}`,
      daily: loadOn(offset),
      acute: round1(rollingSum(offset, 7) / 7),
      chronic: round1(rollingSum(offset, 28) / 28),
    });
  }

  // ---- Volumen semanal por disciplina (6 semanas, minutos) ----
  const brickParentsWithSegments = new Set(
    activities
      .filter((a) => a.parent_brick_id !== null)
      .map((a) => a.parent_brick_id as string)
  );

  const weeklyVolume: WeeklyVolumePoint[] = [];
  for (let w = 5; w >= 0; w--) {
    const start = addDays(weekStart, -7 * w);
    const startISO = toISODate(start);
    const endISO = toISODate(addDays(start, 6));
    const point: WeeklyVolumePoint = {
      label: `${start.getDate()} ${MONTHS_SHORT[start.getMonth()]}`,
      run: 0,
      bike: 0,
      swim: 0,
      gym: 0,
      brick: 0,
    };

    for (const a of activities) {
      if (a.activity_date < startISO || a.activity_date > endISO) continue;
      if (a.discipline === "brick") {
        // Solo cuenta como "brick" si no tiene segmentos desglosados
        if (!brickParentsWithSegments.has(a.id)) point.brick += a.duration_min;
        continue;
      }
      point[a.discipline] += a.duration_min;
    }
    weeklyVolume.push(point);
  }

  // ---- KPIs de la semana actual (Lunes a Domingo) ----
  const weekActivities = activities.filter(
    (a) => a.activity_date >= weekStartISO && a.activity_date <= weekEndISO
  );

  const planned = plannedThisWeek.filter(
    (s) => s.discipline !== "rest" && s.status !== "rescheduled"
  );
  const completed = planned.filter((s) => s.status === "completed");

  let runKm = 0;
  let bikeKm = 0;
  let swimKm = 0;
  for (const a of weekActivities) {
    if (a.discipline === "brick") continue;
    const km = Number(a.distance_km ?? 0);
    if (a.discipline === "run") runKm += km;
    if (a.discipline === "bike") bikeKm += km;
    if (a.discipline === "swim") swimKm += km;
  }

  const acuteLoad7d = rollingSum(0, 7);
  const chronicWeeklyAvg = rollingSum(0, 28) / 4;

  const week: WeekKpis = {
    plannedCount: planned.length,
    completedCount: completed.length,
    compliancePct:
      planned.length > 0
        ? Math.round((completed.length / planned.length) * 100)
        : null,
    totalMinutes: weekActivities
      .filter((a) => a.parent_brick_id === null)
      .reduce((acc, a) => acc + a.duration_min, 0),
    runKm: round1(runKm),
    bikeKm: round1(bikeKm),
    swimM: Math.round(swimKm * 1000),
    gymSessions: weekActivities.filter((a) => a.discipline === "gym").length,
    acuteLoad7d: Math.round(acuteLoad7d),
    chronicLoadWeeklyAvg: Math.round(chronicWeeklyAvg),
    acuteChronicRatio:
      chronicWeeklyAvg > 0 ? Math.round((acuteLoad7d / chronicWeeklyAvg) * 100) / 100 : null,
  };

  return {
    loadTrend,
    weeklyVolume,
    week,
    hasAnyActivity: activities.length > 0,
  };
}

export function formatMinutes(totalMinutes: number): string {
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return `${h}h ${String(m).padStart(2, "0")}m`;
}
