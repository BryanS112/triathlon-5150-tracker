import type { CompletedActivity, PlannedSession } from "@/types/database";
import type { DayStatus } from "@/components/ui/StatusBadge";
import { addDays, getStartOfWeek, parseISODate, toISODate } from "@/lib/date-utils";

export interface StreakDayRecord {
  date: string; // YYYY-MM-DD
  status: DayStatus;
  isRestDay: boolean;
  completedSessionsCount: number;
  plannedSessionsCount: number;
}

export interface StreakSummary {
  currentStreak: number;
  bestStreak: number;
  isStreakActive: boolean;
  /** null cuando no hay días activos programados en la semana actual. */
  weeklyPercentage: number | null;
  completedDaysThisWeek: number;
  scheduledDaysThisWeek: number;
  days: StreakDayRecord[];
  dayStatusMap: Record<string, DayStatus>;
}

export interface CalculateTrainingStreakInput {
  plannedSessions: Array<
    Pick<PlannedSession, "id" | "scheduled_date" | "discipline" | "status">
  >;
  completedActivities: Array<
    Pick<CompletedActivity, "id" | "activity_date" | "planned_session_id">
  >;
  /** Fecha actual en formato YYYY-MM-DD (America/Bogota, calculada tras await connection()). */
  todayISO: string;
  /** Opcional: lunes de la semana a evaluar (por defecto se deriva de todayISO). */
  weekStartISO?: string;
}

/**
 * Evalúa el estado de una fecha individual según sus sesiones planificadas
 * y actividades completadas.
 *
 * Reglas:
 * - Si existe al menos 1 actividad completada o 1 sesión planificada en estado
 *   `completed` o `partial` → COMPLETED (múltiples sesiones el mismo día cuentan como 1 día).
 * - Si solo tiene sesiones de descanso (`discipline === 'rest'`) o reprogramadas
 *   (`status === 'rescheduled'`) sin sesiones activas pendientes → REST_SCHEDULED.
 * - Si tiene sesiones activas no completadas:
 *   - `date < todayISO` o todas marcadas `skipped` → MISSED.
 *   - `date >= todayISO` → PENDING.
 */
export function evaluateDayStatus(
  date: string,
  daySessions: Array<
    Pick<PlannedSession, "id" | "scheduled_date" | "discipline" | "status">
  >,
  dayActivities: Array<
    Pick<CompletedActivity, "id" | "activity_date" | "planned_session_id">
  >,
  todayISO: string
): StreakDayRecord {
  const completedFromPlan = daySessions.filter(
    (s) =>
      s.discipline !== "rest" &&
      s.discipline !== "study" &&
      (s.status === "completed" || s.status === "partial")
  ).length;
  const completedCount = dayActivities.length + completedFromPlan;

  const activePlanned = daySessions.filter(
    (s) =>
      s.discipline !== "rest" &&
      s.discipline !== "study" &&
      s.status !== "rescheduled"
  );
  const hasRestPlanned = daySessions.some(
    (s) =>
      s.discipline === "rest" ||
      s.discipline === "study" ||
      s.status === "rescheduled"
  );

  if (completedCount > 0) {
    return {
      date,
      status: "COMPLETED",
      isRestDay: false,
      completedSessionsCount: completedCount,
      plannedSessionsCount: activePlanned.length,
    };
  }

  if (activePlanned.length === 0 && hasRestPlanned) {
    return {
      date,
      status: "REST_SCHEDULED",
      isRestDay: true,
      completedSessionsCount: 0,
      plannedSessionsCount: 0,
    };
  }

  if (activePlanned.length > 0) {
    const allSkipped = activePlanned.every((s) => s.status === "skipped");
    const isPast = date < todayISO;
    return {
      date,
      status: isPast || allSkipped ? "MISSED" : "PENDING",
      isRestDay: false,
      completedSessionsCount: 0,
      plannedSessionsCount: activePlanned.length,
    };
  }

  // Día sin sesiones planificadas ni actividades registradas: neutral (descanso implícito)
  return {
    date,
    status: "REST_SCHEDULED",
    isRestDay: true,
    completedSessionsCount: 0,
    plannedSessionsCount: 0,
  };
}

/**
 * Motor puro de racha y adherencia semanal sobre registros reales de Supabase.
 *
 * - 100 % determinista: no invoca `new Date()` sin argumentos.
 * - Múltiples entrenamientos el mismo día suman +1 a la racha.
 * - Días de descanso programado (`discipline === 'rest'`) o sin sesiones activas
 *   preservan la racha sin incrementarla ni romperla.
 * - Un día pasado (`date < todayISO`) con sesión activa no completada (`MISSED`)
 *   reinicia la racha a 0.
 * - El día actual (`date === todayISO`) en estado `PENDING` conserva la racha acumulada hasta ayer.
 */
export function calculateTrainingStreak({
  plannedSessions,
  completedActivities,
  todayISO,
  weekStartISO,
}: CalculateTrainingStreakInput): StreakSummary {
  const sessionsByDate = new Map<
    string,
    Array<Pick<PlannedSession, "id" | "scheduled_date" | "discipline" | "status">>
  >();
  const activitiesByDate = new Map<
    string,
    Array<Pick<CompletedActivity, "id" | "activity_date" | "planned_session_id">>
  >();

  const allDates = new Set<string>();

  for (const s of plannedSessions) {
    if (!s.scheduled_date) continue;
    allDates.add(s.scheduled_date);
    const list = sessionsByDate.get(s.scheduled_date) ?? [];
    list.push(s);
    sessionsByDate.set(s.scheduled_date, list);
  }

  for (const a of completedActivities) {
    if (!a.activity_date) continue;
    allDates.add(a.activity_date);
    const list = activitiesByDate.get(a.activity_date) ?? [];
    list.push(a);
    activitiesByDate.set(a.activity_date, list);
  }

  const mondayDate = weekStartISO
    ? parseISODate(weekStartISO)
    : getStartOfWeek(parseISODate(todayISO));
  const weekDates = Array.from({ length: 7 }, (_, idx) =>
    toISODate(addDays(mondayDate, idx))
  );
  for (const d of weekDates) {
    allDates.add(d);
  }
  allDates.add(todayISO);

  const sortedDates = Array.from(allDates).sort((a, b) => a.localeCompare(b));

  const days: StreakDayRecord[] = [];
  const dayStatusMap: Record<string, DayStatus> = {};

  let currentStreak = 0;
  let bestStreak = 0;

  for (const date of sortedDates) {
    const daySessions = sessionsByDate.get(date) ?? [];
    const dayActivities = activitiesByDate.get(date) ?? [];
    const record = evaluateDayStatus(date, daySessions, dayActivities, todayISO);

    days.push(record);
    dayStatusMap[date] = record.status;

    // Solo evaluamos la racha hasta el día de hoy inclusive
    if (date > todayISO) {
      continue;
    }

    if (record.status === "COMPLETED") {
      currentStreak += 1;
      if (currentStreak > bestStreak) {
        bestStreak = currentStreak;
      }
    } else if (record.isRestDay || record.status === "REST_SCHEDULED") {
      // Descanso programado o día sin carga asignada: preserva la racha
      continue;
    } else if (date < todayISO && record.status === "MISSED") {
      // Sesión activa incumplida en el pasado: reinicia la racha
      currentStreak = 0;
    } else if (date === todayISO && record.status === "PENDING") {
      // Hoy sigue pendiente: mantiene la racha acumulada hasta ayer
      continue;
    } else if (date === todayISO && record.status === "MISSED") {
      // Hoy fue marcado explícitamente como omitido
      currentStreak = 0;
    }
  }

  // Cumplimiento de la semana (Lunes a Domingo) sobre días con sesiones activas o actividades
  let scheduledDaysThisWeek = 0;
  let completedDaysThisWeek = 0;

  for (const date of weekDates) {
    const daySessions = sessionsByDate.get(date) ?? [];
    const dayActivities = activitiesByDate.get(date) ?? [];
    const record = evaluateDayStatus(date, daySessions, dayActivities, todayISO);

    const hasActiveScheduleOrActivity =
      record.plannedSessionsCount > 0 || record.completedSessionsCount > 0;

    if (hasActiveScheduleOrActivity) {
      scheduledDaysThisWeek += 1;
      if (record.status === "COMPLETED") {
        completedDaysThisWeek += 1;
      }
    }
  }

  const weeklyPercentage =
    scheduledDaysThisWeek > 0
      ? Math.round((completedDaysThisWeek / scheduledDaysThisWeek) * 100)
      : null;

  return {
    currentStreak,
    bestStreak,
    isStreakActive: currentStreak > 0,
    weeklyPercentage,
    completedDaysThisWeek,
    scheduledDaysThisWeek,
    days,
    dayStatusMap,
  };
}
