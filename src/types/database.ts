export type Discipline = "run" | "bike" | "swim" | "gym" | "brick" | "study" | "rest";

export type ActivityDiscipline = Exclude<Discipline, "rest" | "study">;

export type SessionStatus =
  | "planned"
  | "completed"
  | "partial"
  | "skipped"
  | "rescheduled";

export type ActivitySource = "manual" | "strava" | "fit" | "gpx" | "tcx";
export type BikeType = "mtb" | "stationary" | "road";
export type SwimEnvironment = "pool" | "open_water";
export type AnkleStatus = "green" | "yellow" | "red";

export interface Profile {
  id: string;
  full_name: string | null;
  target_race_name: string | null;
  target_race_date: string | null;
  weight_kg: number | null;
  height_cm: number | null;
  weight_is_confirmed: boolean | null;
  created_at: string;
}

export interface TrainingPhase {
  id: string;
  user_id: string;
  name: string;
  start_date: string; // YYYY-MM-DD
  end_date: string; // YYYY-MM-DD
  objective: string | null;
  phase_order: number;
  created_at: string;
}

export interface PlannedSession {
  id: string;
  user_id: string;
  phase_id: string | null;
  scheduled_date: string; // YYYY-MM-DD
  scheduled_time: string | null; // HH:MM:SS o HH:MM
  discipline: Discipline;
  title: string;
  target_duration_min: number | null;
  target_distance_km: number | null;
  target_rpe: number | null;
  notes: string | null;
  status: SessionStatus;
  notion_page_id?: string | null;
  created_at: string;
  updated_at: string;
}

export interface PlannedSessionInput {
  scheduled_date: string;
  scheduled_time: string | null;
  discipline: Discipline;
  title: string;
  target_duration_min: number | null;
  target_distance_km: number | null;
  target_rpe: number | null;
  status: SessionStatus;
  notes: string | null;
}

export interface CompletedActivity {
  id: string;
  user_id: string;
  planned_session_id: string | null;
  parent_brick_id: string | null;
  activity_date: string;
  discipline: ActivityDiscipline;
  source: ActivitySource;
  external_id: string | null;
  title: string;
  duration_min: number;
  duration_sec?: number | null;
  distance_km: number | null;
  elevation_gain_m: number | null;
  avg_pace_sec_km: number | null;
  avg_speed_kmh: number | null;
  avg_cadence: number | null;
  avg_hr: number | null;
  max_hr: number | null;
  calories_kcal?: number | null;
  resistance_level?: string | null;
  bike_type: BikeType | null;
  swim_environment: SwimEnvironment | null;
  rpe: number | null;
  session_load: number | null;
  notes: string | null;
  created_at: string;
}

export interface GymExercise {
  id: string;
  user_id: string | null;
  name: string;
  muscle_group: string;
  equipment: string | null;
  is_unilateral: boolean | null;
  created_at: string;
}

export interface StrengthSet {
  id: string;
  user_id: string;
  activity_id: string;
  exercise_id: string;
  set_number: number;
  reps: number | null;
  weight_kg: number | null;
  rir: number | null;
  rest_sec: number | null;
  duration_sec: number | null;
  created_at: string;
}

export interface DailyWellness {
  id: string;
  user_id: string;
  log_date: string;
  sleep_hours: number | null;
  sleep_quality: number | null;
  fatigue: number | null;
  soreness: number | null;
  ankle_status: AnkleStatus;
  resting_hr: number | null;
  weight_kg: number | null;
  notes: string | null;
  created_at: string;
}

export type IntegrationProvider = "strava" | "notion" | "calendar_ics";

/** Fila de integration_connections SIN tokens (los tokens nunca llegan al cliente). */
export interface IntegrationConnectionSafe {
  id: string;
  user_id: string;
  provider: IntegrationProvider;
  expires_at: string | null;
  external_account_id: string | null;
  config: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export type ZoneKey = "Z1" | "Z2" | "Z3" | "Z4" | "Z5";

export interface ZoneEntry {
  zone: ZoneKey;
  name: string;
  metric_range: string;
  hr_range: string;
  rpe_range: string;
  purpose: string;
}

export interface TrainingZone {
  id: string;
  user_id: string;
  discipline: "run" | "bike" | "swim";
  calibration_test: string | null;
  calibration_date: string | null;
  hr_max: number | null;
  hr_rest: number | null;
  zones: ZoneEntry[];
  notes: string | null;
  updated_at: string;
}
