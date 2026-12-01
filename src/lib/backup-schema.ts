import type {
  CompletedActivity,
  DailyWellness,
  GymExercise,
  PlannedSession,
  Profile,
  StrengthSet,
  TrainingPhase,
  TrainingZone,
} from "@/types/database";

export interface TriathlonBackupV1 {
  version: 1;
  app: "triathlon-5150-tracker";
  exportedAt: string;
  athlete: Partial<Profile> | null;
  training_phases: TrainingPhase[];
  planned_sessions: PlannedSession[];
  completed_activities: CompletedActivity[];
  daily_wellness: DailyWellness[];
  training_zones: TrainingZone[];
  gym_exercises: GymExercise[];
  strength_sets: StrengthSet[];
}

export interface BackupSummary {
  phases: number;
  plannedSessions: number;
  completedActivities: number;
  wellnessLogs: number;
  trainingZones: number;
  gymExercises: number;
  strengthSets: number;
}

function asArray<T>(val: unknown): T[] | null {
  return Array.isArray(val) ? (val as T[]) : null;
}

export function summarizeBackup(data: TriathlonBackupV1): BackupSummary {
  return {
    phases: data.training_phases.length,
    plannedSessions: data.planned_sessions.length,
    completedActivities: data.completed_activities.length,
    wellnessLogs: data.daily_wellness.length,
    trainingZones: data.training_zones.length,
    gymExercises: data.gym_exercises.length,
    strengthSets: data.strength_sets.length,
  };
}

export function validateBackupPayload(
  raw: unknown
):
  | { ok: true; data: TriathlonBackupV1; summary: BackupSummary }
  | { ok: false; error: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { ok: false, error: "El archivo JSON debe ser un objeto válido." };
  }

  const obj = raw as Record<string, unknown>;
  if (obj.version !== 1) {
    return {
      ok: false,
      error: "Versión de respaldo no compatible (se esperaba version: 1).",
    };
  }

  const training_phases = asArray<TrainingPhase>(obj.training_phases) ?? [];
  const planned_sessions = asArray<PlannedSession>(obj.planned_sessions) ?? [];
  const completed_activities =
    asArray<CompletedActivity>(obj.completed_activities) ?? [];
  const daily_wellness = asArray<DailyWellness>(obj.daily_wellness) ?? [];
  const training_zones = asArray<TrainingZone>(obj.training_zones) ?? [];
  const gym_exercises = asArray<GymExercise>(obj.gym_exercises) ?? [];
  const strength_sets = asArray<StrengthSet>(obj.strength_sets) ?? [];

  if (
    obj.planned_sessions !== undefined &&
    !Array.isArray(obj.planned_sessions)
  ) {
    return { ok: false, error: "El campo 'planned_sessions' debe ser un arreglo." };
  }
  if (
    obj.completed_activities !== undefined &&
    !Array.isArray(obj.completed_activities)
  ) {
    return {
      ok: false,
      error: "El campo 'completed_activities' debe ser un arreglo.",
    };
  }
  if (obj.daily_wellness !== undefined && !Array.isArray(obj.daily_wellness)) {
    return { ok: false, error: "El campo 'daily_wellness' debe ser un arreglo." };
  }

  for (const s of planned_sessions) {
    if (!s || typeof s !== "object" || !s.scheduled_date || !s.title || !s.discipline) {
      return {
        ok: false,
        error: "Hay sesiones planificadas sin fecha, título o disciplina.",
      };
    }
  }

  for (const a of completed_activities) {
    if (!a || typeof a !== "object" || !a.activity_date || !a.title || !a.discipline) {
      return {
        ok: false,
        error: "Hay actividades completadas sin fecha, título o disciplina.",
      };
    }
  }

  for (const w of daily_wellness) {
    if (!w || typeof w !== "object" || !w.log_date) {
      return {
        ok: false,
        error: "Hay registros de bienestar (wellness) sin fecha.",
      };
    }
  }

  const normalized: TriathlonBackupV1 = {
    version: 1,
    app: "triathlon-5150-tracker",
    exportedAt:
      typeof obj.exportedAt === "string"
        ? obj.exportedAt
        : new Date().toISOString(),
    athlete:
      obj.athlete && typeof obj.athlete === "object" && !Array.isArray(obj.athlete)
        ? (obj.athlete as Partial<Profile>)
        : null,
    training_phases,
    planned_sessions,
    completed_activities,
    daily_wellness,
    training_zones,
    gym_exercises,
    strength_sets,
  };

  return {
    ok: true,
    data: normalized,
    summary: summarizeBackup(normalized),
  };
}
