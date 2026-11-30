import {
  addDays,
  getStartOfWeek,
  parseISODate,
  toISODate,
} from "@/lib/date-utils";
import { round2 } from "@/lib/format-metrics";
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

export interface EvolutionProWeekStats {
  sessionsCount: number;
  durationMin: number;
  durationSecRemainder: number;
  distanceKm: number;
  avgCadenceRpm: number | null;
  avgSpeedKmh: number | null;
  totalCaloriesKcal: number;
  latestResistanceLevel: string | null;
}

export interface DisciplinePlannedVsActual {
  discipline: "run" | "bike" | "swim" | "gym" | "brick";
  label: string;
  unit: "km" | "m" | "sesiones";
  plannedSessions: number;
  completedPlanSessions: number;
  actualActivitiesCount: number;
  plannedMinutes: number;
  actualMinutes: number;
  actualSecondsRemainder: number;
  plannedDistance: number;
  actualDistance: number;
  plannedLoadSrpe: number;
  actualLoadSrpe: number;
  compliancePct: number | null;
  sessionCompliancePct: number | null;
  durationCompliancePct: number | null;
  distanceCompliancePct: number | null;
}

export interface PlannedVsActualWeek {
  plannedSessionsCount: number;
  completedPlanSessionsCount: number;
  partialPlanSessionsCount: number;
  skippedPlanSessionsCount: number;
  pendingPlanSessionsCount: number;
  actualActivitiesCount: number;
  sessionCompliancePct: number | null;

  plannedMinutes: number;
  actualMinutes: number;
  actualSecondsRemainder: number;
  durationCompliancePct: number | null;

  plannedDistanceKm: number;
  actualDistanceKm: number;
  distanceCompliancePct: number | null;

  plannedLoadSrpe: number;
  actualLoadSrpe: number;
  loadCompliancePct: number | null;

  byDiscipline: {
    bike: DisciplinePlannedVsActual;
    run: DisciplinePlannedVsActual;
    swim: DisciplinePlannedVsActual;
    gym: DisciplinePlannedVsActual;
    brick: DisciplinePlannedVsActual;
  };
  evolutionPro: EvolutionProWeekStats;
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
  plannedVsActual: PlannedVsActualWeek;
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

export function computeActivitySrpe(
  a: Pick<CompletedActivity, "duration_min" | "duration_sec" | "rpe" | "session_load">
): number {
  if (a.rpe != null) {
    const totalMinutes = a.duration_min + (a.duration_sec ?? 0) / 60;
    return Math.round(totalMinutes * a.rpe);
  }
  return a.session_load ?? 0;
}

/**
 * Construye el comparativo semanal Planificado vs. Real (sesiones, tiempo, distancia,
 * carga sRPE, desglose por disciplina y telemetría de bicicleta estática Evolution Pro).
 * - Funciona de forma segura con 0 sesiones planificadas o 0 completadas (sin inventar datos).
 */
export function buildPlannedVsActualWeek(
  weekActivities: CompletedActivity[],
  plannedThisWeek: PlannedSession[]
): PlannedVsActualWeek {
  const actionablePlanned = plannedThisWeek.filter(
    (s) =>
      s.discipline !== "rest" &&
      s.discipline !== "study" &&
      s.status !== "rescheduled"
  );

  const plannedSessionsCount = actionablePlanned.length;
  const completedPlanSessionsCount = actionablePlanned.filter(
    (s) => s.status === "completed"
  ).length;
  const partialPlanSessionsCount = actionablePlanned.filter(
    (s) => s.status === "partial"
  ).length;
  const skippedPlanSessionsCount = actionablePlanned.filter(
    (s) => s.status === "skipped"
  ).length;
  const pendingPlanSessionsCount = actionablePlanned.filter(
    (s) => s.status === "planned"
  ).length;

  const sessionCompliancePct =
    plannedSessionsCount > 0
      ? Math.round(
          ((completedPlanSessionsCount + partialPlanSessionsCount * 0.5) /
            plannedSessionsCount) *
            100
        )
      : null;

  const parents = weekActivities.filter((a) => a.parent_brick_id === null);
  const actualActivitiesCount = parents.length;

  const plannedMinutes = actionablePlanned.reduce(
    (acc, s) => acc + (s.target_duration_min ?? 0),
    0
  );
  const rawParentMin = parents.reduce((acc, a) => acc + a.duration_min, 0);
  const rawParentSec = parents.reduce(
    (acc, a) => acc + (a.duration_sec ?? 0),
    0
  );
  const actualMinutes = rawParentMin + Math.floor(rawParentSec / 60);
  const actualSecondsRemainder = rawParentSec % 60;
  const actualTotalMinFloat = rawParentMin + rawParentSec / 60;

  const durationCompliancePct =
    plannedMinutes > 0
      ? Math.round((actualTotalMinFloat / plannedMinutes) * 100)
      : null;

  const plannedDistanceKm = round2(
    actionablePlanned.reduce(
      (acc, s) => acc + Number(s.target_distance_km ?? 0),
      0
    )
  );

  const brickParentsWithSegments = new Set(
    weekActivities
      .filter((a) => a.parent_brick_id !== null)
      .map((a) => a.parent_brick_id as string)
  );

  let actualDistanceKmSum = 0;
  for (const a of weekActivities) {
    if (a.discipline === "brick" && brickParentsWithSegments.has(a.id)) {
      continue;
    }
    actualDistanceKmSum += Number(a.distance_km ?? 0);
  }
  const actualDistanceKm = round2(actualDistanceKmSum);

  const distanceCompliancePct =
    plannedDistanceKm > 0
      ? Math.round((actualDistanceKm / plannedDistanceKm) * 100)
      : null;

  const plannedLoadSrpe = Math.round(
    actionablePlanned.reduce(
      (acc, s) => acc + (s.target_duration_min ?? 0) * Number(s.target_rpe ?? 0),
      0
    )
  );
  const actualLoadSrpe = parents.reduce(
    (acc, a) => acc + computeActivitySrpe(a),
    0
  );
  const loadCompliancePct =
    plannedLoadSrpe > 0
      ? Math.round((actualLoadSrpe / plannedLoadSrpe) * 100)
      : null;

  const buildDisciplineRow = (
    discipline: "run" | "bike" | "swim" | "gym" | "brick",
    label: string,
    unit: "km" | "m" | "sesiones"
  ): DisciplinePlannedVsActual => {
    const planForD = actionablePlanned.filter(
      (s) => s.discipline === discipline
    );
    const dPlannedSessions = planForD.length;
    const dCompletedPlan = planForD.filter(
      (s) => s.status === "completed"
    ).length;
    const dPartialPlan = planForD.filter((s) => s.status === "partial").length;

    const actualForD =
      discipline === "brick" || discipline === "gym"
        ? weekActivities.filter(
            (a) => a.discipline === discipline && a.parent_brick_id === null
          )
        : weekActivities.filter((a) => a.discipline === discipline);

    const dActualCount = actualForD.length;
    const dPlannedMin = planForD.reduce(
      (acc, s) => acc + (s.target_duration_min ?? 0),
      0
    );
    const dRawMin = actualForD.reduce((acc, a) => acc + a.duration_min, 0);
    const dRawSec = actualForD.reduce(
      (acc, a) => acc + (a.duration_sec ?? 0),
      0
    );
    const dActualMin = dRawMin + Math.floor(dRawSec / 60);
    const dActualSecRem = dRawSec % 60;
    const dActualMinFloat = dRawMin + dRawSec / 60;

    const dPlannedRawKm = planForD.reduce(
      (acc, s) => acc + Number(s.target_distance_km ?? 0),
      0
    );
    const dActualRawKm = actualForD.reduce(
      (acc, a) => acc + Number(a.distance_km ?? 0),
      0
    );

    const dPlannedDist =
      discipline === "swim"
        ? Math.round(dPlannedRawKm * 1000)
        : discipline === "gym"
          ? 0
          : round2(dPlannedRawKm);
    const dActualDist =
      discipline === "swim"
        ? Math.round(dActualRawKm * 1000)
        : discipline === "gym"
          ? 0
          : round2(dActualRawKm);

    const dPlannedLoad = Math.round(
      planForD.reduce(
        (acc, s) => acc + (s.target_duration_min ?? 0) * Number(s.target_rpe ?? 0),
        0
      )
    );
    const dActualLoad = actualForD.reduce(
      (acc, a) => acc + computeActivitySrpe(a),
      0
    );

    const dSessionPct =
      dPlannedSessions > 0
        ? Math.round(
            ((dCompletedPlan + dPartialPlan * 0.5) / dPlannedSessions) * 100
          )
        : null;
    const dDurationPct =
      dPlannedMin > 0
        ? Math.round((dActualMinFloat / dPlannedMin) * 100)
        : null;
    const dDistancePct =
      dPlannedDist > 0 ? Math.round((dActualDist / dPlannedDist) * 100) : null;

    const dCompliancePct = dDurationPct ?? dDistancePct ?? dSessionPct;

    return {
      discipline,
      label,
      unit,
      plannedSessions: dPlannedSessions,
      completedPlanSessions: dCompletedPlan,
      actualActivitiesCount: dActualCount,
      plannedMinutes: dPlannedMin,
      actualMinutes: dActualMin,
      actualSecondsRemainder: dActualSecRem,
      plannedDistance: dPlannedDist,
      actualDistance: dActualDist,
      plannedLoadSrpe: dPlannedLoad,
      actualLoadSrpe: dActualLoad,
      compliancePct: dCompliancePct,
      sessionCompliancePct: dSessionPct,
      durationCompliancePct: dDurationPct,
      distanceCompliancePct: dDistancePct,
    };
  };

  // Estadísticas dedicadas de Ciclismo Indoor (Evolution Pro)
  const stationaryBikes = weekActivities.filter(
    (a) =>
      a.discipline === "bike" &&
      (a.bike_type === "stationary" ||
        a.calories_kcal != null ||
        Boolean(a.resistance_level?.trim()) ||
        a.duration_sec != null)
  );
  const stRawMin = stationaryBikes.reduce((acc, a) => acc + a.duration_min, 0);
  const stRawSec = stationaryBikes.reduce(
    (acc, a) => acc + (a.duration_sec ?? 0),
    0
  );
  const stWithCadence = stationaryBikes.filter(
    (a) => a.avg_cadence != null && a.avg_cadence > 0
  );
  const stWithSpeed = stationaryBikes.filter(
    (a) => a.avg_speed_kmh != null && Number(a.avg_speed_kmh) > 0
  );
  const latestResistance =
    [...stationaryBikes]
      .reverse()
      .find((a) => a.resistance_level?.trim())
      ?.resistance_level?.trim() ?? null;

  const evolutionPro: EvolutionProWeekStats = {
    sessionsCount: stationaryBikes.length,
    durationMin: stRawMin + Math.floor(stRawSec / 60),
    durationSecRemainder: stRawSec % 60,
    distanceKm: round2(
      stationaryBikes.reduce((acc, a) => acc + Number(a.distance_km ?? 0), 0)
    ),
    avgCadenceRpm:
      stWithCadence.length > 0
        ? Math.round(
            stWithCadence.reduce(
              (acc, a) => acc + Number(a.avg_cadence ?? 0),
              0
            ) / stWithCadence.length
          )
        : null,
    avgSpeedKmh:
      stWithSpeed.length > 0
        ? round1(
            stWithSpeed.reduce(
              (acc, a) => acc + Number(a.avg_speed_kmh ?? 0),
              0
            ) / stWithSpeed.length
          )
        : null,
    totalCaloriesKcal: stationaryBikes.reduce(
      (acc, a) => acc + (a.calories_kcal ?? 0),
      0
    ),
    latestResistanceLevel: latestResistance,
  };

  return {
    plannedSessionsCount,
    completedPlanSessionsCount,
    partialPlanSessionsCount,
    skippedPlanSessionsCount,
    pendingPlanSessionsCount,
    actualActivitiesCount,
    sessionCompliancePct,
    plannedMinutes,
    actualMinutes,
    actualSecondsRemainder,
    durationCompliancePct,
    plannedDistanceKm,
    actualDistanceKm,
    distanceCompliancePct,
    plannedLoadSrpe,
    actualLoadSrpe,
    loadCompliancePct,
    byDiscipline: {
      bike: buildDisciplineRow("bike", "Ciclismo", "km"),
      run: buildDisciplineRow("run", "Carrera", "km"),
      swim: buildDisciplineRow("swim", "Natación", "m"),
      gym: buildDisciplineRow("gym", "Gimnasio", "sesiones"),
      brick: buildDisciplineRow("brick", "Brick", "km"),
    },
    evolutionPro,
  };
}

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
      (dailyLoad.get(a.activity_date) ?? 0) + computeActivitySrpe(a)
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

  const plannedVsActual = buildPlannedVsActualWeek(
    weekActivities,
    plannedThisWeek
  );

  const acuteLoad7d = rollingSum(0, 7);
  const chronicWeeklyAvg = rollingSum(0, 28) / 4;

  const week: WeekKpis = {
    plannedCount: plannedVsActual.plannedSessionsCount,
    completedCount: plannedVsActual.completedPlanSessionsCount,
    compliancePct: plannedVsActual.sessionCompliancePct,
    totalMinutes: plannedVsActual.actualMinutes,
    runKm: plannedVsActual.byDiscipline.run.actualDistance,
    bikeKm: plannedVsActual.byDiscipline.bike.actualDistance,
    swimM: plannedVsActual.byDiscipline.swim.actualDistance,
    gymSessions: plannedVsActual.byDiscipline.gym.actualActivitiesCount,
    acuteLoad7d: Math.round(acuteLoad7d),
    chronicLoadWeeklyAvg: Math.round(chronicWeeklyAvg),
    acuteChronicRatio:
      chronicWeeklyAvg > 0
        ? Math.round((acuteLoad7d / chronicWeeklyAvg) * 100) / 100
        : null,
    plannedVsActual,
  };

  return {
    loadTrend,
    weeklyVolume,
    week,
    hasAnyActivity: activities.length > 0,
  };
}

export function formatMinutes(totalMinutes: number, extraSec = 0): string {
  const safeMin = Math.max(0, Math.floor(totalMinutes));
  const safeSec = Math.max(0, Math.min(59, Math.round(extraSec)));
  const h = Math.floor(safeMin / 60);
  const m = safeMin % 60;
  if (safeSec > 0) {
    return h === 0
      ? `${m}m ${String(safeSec).padStart(2, "0")}s`
      : `${h}h ${String(m).padStart(2, "0")}m ${String(safeSec).padStart(2, "0")}s`;
  }
  return `${h}h ${String(m).padStart(2, "0")}m`;
}

