// GENERADO A PARTIR DE LOS IMPORTS - VERIFICAR

/**
 * Extraído de:
 * - src/lib/streakCalculator.ts (línea 1)
 * - src/components/StatusBadge.tsx (líneas 2, 5, 9-33)
 * - src/components/TodayWorkoutCard.tsx (líneas 3, 10)
 * - src/components/CalendarDayColumn.tsx (líneas 3, 11)
 * - src/app/actions/workouts.ts (líneas 78, 116-120)
 * - src/hooks/useStreak.ts (líneas 68-72)
 */
export type DayStatus = 'COMPLETED' | 'PENDING' | 'MISSED' | 'REST_SCHEDULED';

/**
 * Extraído de:
 * - src/lib/streakCalculator.ts (líneas 3-8)
 * - src/app/actions/workouts.ts (líneas 7, 123-128)
 * - src/hooks/useStreak.ts (líneas 6, 75-80)
 * - tests/unit/streakCalculator.test.ts (líneas 3, 10-14)
 */
export interface DayRecord {
  date: string; // ISO format 'YYYY-MM-DD'
  status: DayStatus;
  isRestDay: boolean;
  completedWorkoutsCount: number;
}

/**
 * Extraído de:
 * - src/lib/streakCalculator.ts (líneas 10-17)
 * - src/hooks/useStreak.ts (líneas 6, 21-28, 117-122)
 * - tests/unit/streakCalculator.test.ts (líneas 18-20, 179-181)
 */
export interface StreakEvaluationResult {
  currentStreak: number;
  bestStreak: number;
  isStreakActive: boolean;
  weeklyCompletionPercentage: number;
  completedDaysThisWeek: number;
  scheduledDaysThisWeek: number;
}

/**
 * Extraído de:
 * - src/components/WorkoutSessionModal.tsx (líneas 4, 52, 55, 59, 84-92, 159, 220, 233, 248)
 * - src/app/actions/workouts.ts (línea 90)
 * - supabase-schema.sql (línea 13: enum 'GYM' | 'RUN' | 'BIKE' | 'SWIM' | 'REST' | 'RECOVERY')
 */
export type DisciplineType =
  | 'GYM'
  | 'RUN'
  | 'BIKE'
  | 'SWIM'
  | 'REST' // TODO: Verificar si el modal recibe sesiones de tipo 'REST' o solo 'GYM' | 'RUN' | 'BIKE' | 'SWIM'
  | 'RECOVERY'; // TODO: Verificar si el modal recibe sesiones de tipo 'RECOVERY'

/**
 * Extraído de:
 * - src/components/WorkoutSessionModal.tsx (líneas 4, 9-10, 22-23, 50, 52, 110, 113, 115, 137-138, 159)
 * - src/app/actions/workouts.ts (líneas 55-84, tabla 'workout_sessions')
 * - supabase-schema.sql (líneas 66-85, tabla public.workout_sessions)
 */
export interface WorkoutSession {
  id: string;
  user_id?: string; // Usado en workouts.ts línea 59 (.eq('user_id', user.id))
  scheduled_date: string; // Usado en WorkoutSessionModal.tsx línea 113 y workouts.ts línea 102
  discipline: DisciplineType; // Usado en WorkoutSessionModal.tsx líneas 52, 110, 159, 205
  title: string; // Usado en WorkoutSessionModal.tsx línea 115
  planned_duration_min: number; // Usado en WorkoutSessionModal.tsx líneas 22, 137
  planned_distance_m?: number | null; // Usado en WorkoutSessionModal.tsx líneas 23, 138
  actual_duration_min?: number | null; // Actualizado en workouts.ts línea 72
  actual_distance_m?: number | null; // Actualizado en workouts.ts línea 73
  rpe_score?: number | null; // Actualizado en workouts.ts línea 74
  avg_heart_rate?: number | null; // Actualizado en workouts.ts línea 75
  avg_power_watts?: number | null; // Actualizado en workouts.ts línea 76
  notes?: string | null; // Actualizado en workouts.ts línea 77
  status?: DayStatus; // Actualizado en workouts.ts línea 78 y leído en línea 102
  completed_at?: string | null; // Actualizado en workouts.ts línea 79
  description?: string | null; // TODO: Presente en supabase-schema.sql (línea 72), no leído directamente en los componentes extraídos
  avg_pace_per_km?: string | null; // TODO: Presente en supabase-schema.sql como interval (línea 79), verificar tipo en cliente
  created_at?: string; // TODO: Presente en supabase-schema.sql (línea 84)
}
