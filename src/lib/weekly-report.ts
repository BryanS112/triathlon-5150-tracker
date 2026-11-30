import { DEFAULT_5150_PHASES, DISCIPLINE_CONFIG, SESSION_STATUS_CONFIG } from "@/lib/constants";
import { ANKLE_STATUS_CONFIG } from "@/lib/wellness";
import { PLAN_JSON_EXAMPLE } from "@/lib/plan-import";
import {
  buildPlannedVsActualWeek,
  computeActivitySrpe,
  formatMinutes,
  type PlannedVsActualWeek,
} from "@/lib/dashboard-metrics";
import {
  formatDistanceKm,
  formatDurationWithSeconds,
  formatPaceFromSeconds,
} from "@/lib/format-metrics";
import { formatShortDateES } from "@/lib/date-utils";
import type {
  AnkleStatus,
  BikeType,
  CompletedActivity,
  DailyWellness,
  GymExercise,
  PlannedSession,
  Profile,
  StrengthSet,
  TrainingPhase,
  TrainingZone,
  ZoneEntry,
} from "@/types/database";
import type { TrainingAlert } from "@/lib/training-alerts";

const BIKE_LABELS: Record<BikeType, string> = {
  road: "Ruta",
  mtb: "MTB",
  stationary: "Estática / Evolution Pro",
};

export interface WeeklyReportInput {
  weekStartISO: string;
  weekEndISO: string;
  todayISO: string;
  profile: Pick<Profile, "full_name" | "target_race_name" | "target_race_date" | "weight_kg"> | null;
  phases: TrainingPhase[];
  plannedSessions: PlannedSession[];
  completedActivities: CompletedActivity[];
  strengthSets: StrengthSet[];
  gymExercises: GymExercise[];
  wellnessLogs: DailyWellness[];
  trainingZones: TrainingZone[];
  activeAlerts: TrainingAlert[];
}

export interface GymExerciseReportItem {
  exerciseName: string;
  muscleGroup: string;
  equipment: string | null;
  setsCount: number;
  bestSet: {
    weightKg: number | null;
    reps: number | null;
    durationSec: number | null;
    rir: number | null;
  };
  totalVolumeKg: number;
}

export interface GymSessionReportItem {
  id: string;
  date: string;
  title: string;
  durationMin: number;
  rpe: number | null;
  loadSrpe: number;
  totalSets: number;
  totalVolumeKg: number;
  exercises: GymExerciseReportItem[];
  notes: string | null;
}

export interface WeeklyReportSummary {
  week: {
    startISO: string;
    endISO: string;
    generatedOnISO: string;
  };
  athlete: {
    name: string | null;
    weightKg: number | null;
    targetRaceName: string;
    targetRaceDate: string;
    daysToRace: number;
    activePhase: {
      order: number;
      name: string;
      startDate: string;
      endDate: string;
      objective: string | null;
    } | null;
  };
  plannedVsActual: PlannedVsActualWeek;
  compliance: {
    plannedTotal: number;
    completed: number;
    partial: number;
    skipped: number;
    pending: number;
    rescheduled: number;
    restDaysPlanned: number;
    compliancePct: number | null;
    sessions: Array<{
      date: string;
      discipline: string;
      title: string;
      targetDurationMin: number | null;
      targetDistanceKm: number | null;
      targetRpe: number | null;
      status: string;
      notes: string | null;
    }>;
  };
  trainingLoadAndVolume: {
    totalSessions: number;
    totalDurationMin: number;
    totalDurationFormatted: string;
    totalLoadSrpe: number;
    run: {
      sessions: number;
      durationMin: number;
      distanceKm: number;
      elevationGainM: number;
      avgPaceFormatted: string | null;
    };
    bike: {
      sessions: number;
      durationMin: number;
      distanceKm: number;
      elevationGainM: number;
      byTypeKm: Record<BikeType, number>;
    };
    swim: {
      sessions: number;
      durationMin: number;
      distanceM: number;
      poolM: number;
      openWaterM: number;
    };
    gym: {
      sessions: number;
      durationMin: number;
      totalSets: number;
      totalVolumeKg: number;
    };
    bricks: {
      sessions: number;
      items: Array<{
        date: string;
        title: string;
        durationMin: number;
        rpe: number | null;
        loadSrpe: number;
        segments: Array<{
          discipline: string;
          durationMin: number;
          distanceKm: number | null;
        }>;
      }>;
    };
    activitiesLog: Array<{
      date: string;
      discipline: string;
      title: string;
      durationMin: number;
      durationSec: number | null;
      distanceKm: number | null;
      avgSpeedKmh: number | null;
      avgCadence: number | null;
      caloriesKcal: number | null;
      resistanceLevel: string | null;
      rpe: number | null;
      loadSrpe: number;
      avgHr: number | null;
      notes: string | null;
    }>;
  };
  strength: {
    sessionsCount: number;
    totalSets: number;
    totalVolumeKg: number;
    sessions: GymSessionReportItem[];
  };
  wellness: {
    daysLogged: number;
    avgSleepHours: number | null;
    avgSleepQuality: number | null;
    avgFatigue: number | null;
    avgSoreness: number | null;
    avgRestingHr: number | null;
    latestWeightKg: number | null;
    ankleCounts: Record<AnkleStatus, number>;
    dominantAnkleStatus: AnkleStatus | null;
    notes: Array<{ date: string; ankleStatus: string; note: string }>;
  };
  zones: Array<{
    discipline: string;
    status: "calibrated" | "pending";
    statusLabel: string;
    calibrationTest: string | null;
    calibrationDate: string | null;
    hrMax: number | null;
    hrRest: number | null;
    notes: string | null;
    entries: ZoneEntry[];
  }>;
  activeAlerts: Array<{ severity: string; title: string; message: string }>;
  coachContext: {
    alerts: string[];
    questionsForCoach: string[];
  };
}

const round1 = (n: number) => Math.round(n * 10) / 10;
const round2 = (n: number) => Math.round(n * 100) / 100;

function avgOf(values: Array<number | null | undefined>): number | null {
  const valid = values.filter((v): v is number => typeof v === "number" && !Number.isNaN(v));
  if (valid.length === 0) return null;
  return round1(valid.reduce((a, b) => a + b, 0) / valid.length);
}

function formatRunPaceFromSeconds(totalDurationSec: number, totalDistanceKm: number): string | null {
  if (totalDistanceKm <= 0 || totalDurationSec <= 0) return null;
  return formatPaceFromSeconds(Math.round(totalDurationSec / totalDistanceKm), "/km");
}

function daysBetweenISO(fromISO: string, toISO: string): number {
  const [fy, fm, fd] = fromISO.split("-").map(Number);
  const [ty, tm, td] = toISO.split("-").map(Number);
  const a = Date.UTC(fy, (fm || 1) - 1, fd || 1);
  const b = Date.UTC(ty, (tm || 1) - 1, td || 1);
  return Math.max(0, Math.round((b - a) / 86_400_000));
}

export function compileWeeklyReportSummary(input: WeeklyReportInput): WeeklyReportSummary {
  const raceName = input.profile?.target_race_name?.trim() || "5150 Cartagena";
  const raceDate = input.profile?.target_race_date || "2027-09-05";
  const daysToRace = daysBetweenISO(input.todayISO, raceDate);

  // Etapa activa (de BD o semilla de referencia si aún no se han inicializado)
  const phaseSource =
    input.phases.length > 0
      ? input.phases.map((p) => ({
          order: p.phase_order,
          name: p.name,
          startDate: p.start_date,
          endDate: p.end_date,
          objective: p.objective,
        }))
      : DEFAULT_5150_PHASES.map((p) => ({
          order: p.phase_order,
          name: p.name,
          startDate: p.start_date,
          endDate: p.end_date,
          objective: p.objective,
        }));

  const activePhase =
    phaseSource.find(
      (p) => p.startDate <= input.weekEndISO && p.endDate >= input.weekStartISO
    ) ?? null;

  // ---- Cumplimiento de sesiones planificadas ----
  const restDaysPlanned = input.plannedSessions.filter((s) => s.discipline === "rest").length;
  const actionablePlanned = input.plannedSessions.filter(
    (s) =>
      s.discipline !== "rest" &&
      s.discipline !== "study" &&
      s.status !== "rescheduled"
  );
  const completedCount = actionablePlanned.filter((s) => s.status === "completed").length;
  const partialCount = actionablePlanned.filter((s) => s.status === "partial").length;
  const skippedCount = actionablePlanned.filter((s) => s.status === "skipped").length;
  const pendingCount = actionablePlanned.filter((s) => s.status === "planned").length;
  const rescheduledCount = input.plannedSessions.filter((s) => s.status === "rescheduled").length;

  const compliancePct =
    actionablePlanned.length > 0
      ? Math.round(((completedCount + partialCount * 0.5) / actionablePlanned.length) * 100)
      : null;

  // ---- Actividades completadas (evitando doble conteo en Bricks) ----
  const parents = input.completedActivities.filter((a) => a.parent_brick_id === null);
  const segmentsByParent = new Map<string, CompletedActivity[]>();
  for (const act of input.completedActivities) {
    if (!act.parent_brick_id) continue;
    const list = segmentsByParent.get(act.parent_brick_id) ?? [];
    list.push(act);
    segmentsByParent.set(act.parent_brick_id, list);
  }

  const sumDurationParts = (items: CompletedActivity[]) => {
    const rawMin = items.reduce((acc, a) => acc + a.duration_min, 0);
    const rawSec = items.reduce((acc, a) => acc + (a.duration_sec ?? 0), 0);
    return {
      minutes: rawMin + Math.floor(rawSec / 60),
      extraSec: rawSec % 60,
      totalSeconds: rawMin * 60 + rawSec,
    };
  };

  const totalDur = sumDurationParts(parents);
  const totalDurationMin = totalDur.minutes;
  const totalLoadSrpe = parents.reduce((acc, a) => acc + computeActivitySrpe(a), 0);

  // Para volumen por disciplina usamos actividades no-brick (incluye segmentos de un brick)
  const nonBrick = input.completedActivities.filter((a) => a.discipline !== "brick");
  const runActs = nonBrick.filter((a) => a.discipline === "run");
  const bikeActs = nonBrick.filter((a) => a.discipline === "bike");
  const swimActs = nonBrick.filter((a) => a.discipline === "swim");
  const gymParents = parents.filter((a) => a.discipline === "gym");
  const brickParents = parents.filter((a) => a.discipline === "brick");

  const runDur = sumDurationParts(runActs);
  const runDuration = runDur.minutes;
  const runDistance = round2(runActs.reduce((acc, a) => acc + Number(a.distance_km ?? 0), 0));
  const runElev = runActs.reduce((acc, a) => acc + Number(a.elevation_gain_m ?? 0), 0);

  const bikeDur = sumDurationParts(bikeActs);
  const bikeDuration = bikeDur.minutes;
  const bikeDistance = round2(bikeActs.reduce((acc, a) => acc + Number(a.distance_km ?? 0), 0));
  const bikeElev = bikeActs.reduce((acc, a) => acc + Number(a.elevation_gain_m ?? 0), 0);
  const byTypeKm: Record<BikeType, number> = { road: 0, mtb: 0, stationary: 0 };
  for (const b of bikeActs) {
    const key: BikeType = b.bike_type ?? "road";
    byTypeKm[key] = round2(byTypeKm[key] + Number(b.distance_km ?? 0));
  }

  const swimDur = sumDurationParts(swimActs);
  const swimDuration = swimDur.minutes;
  const swimMeters = Math.round(
    swimActs.reduce((acc, a) => acc + Number(a.distance_km ?? 0) * 1000, 0)
  );
  const poolM = Math.round(
    swimActs
      .filter((a) => a.swim_environment !== "open_water")
      .reduce((acc, a) => acc + Number(a.distance_km ?? 0) * 1000, 0)
  );
  const openWaterM = Math.max(0, swimMeters - poolM);

  // ---- Gimnasio y series de fuerza ----
  const exerciseById = new Map<string, GymExercise>();
  for (const ex of input.gymExercises) exerciseById.set(ex.id, ex);

  const setsByActivity = new Map<string, StrengthSet[]>();
  for (const set of input.strengthSets) {
    const list = setsByActivity.get(set.activity_id) ?? [];
    list.push(set);
    setsByActivity.set(set.activity_id, list);
  }

  let totalGymSets = 0;
  let totalGymVolumeKg = 0;

  const gymSessions: GymSessionReportItem[] = gymParents.map((act) => {
    const sets = (setsByActivity.get(act.id) ?? []).sort(
      (a, b) => a.set_number - b.set_number
    );
    const byExercise = new Map<string, StrengthSet[]>();
    for (const s of sets) {
      const list = byExercise.get(s.exercise_id) ?? [];
      list.push(s);
      byExercise.set(s.exercise_id, list);
    }

    let sessionVol = 0;
    const exercises: GymExerciseReportItem[] = [];

    for (const [exerciseId, exSets] of byExercise.entries()) {
      const meta = exerciseById.get(exerciseId);
      let exVol = 0;
      let best: StrengthSet = exSets[0];

      for (const s of exSets) {
        const w = Number(s.weight_kg ?? 0);
        const r = Number(s.reps ?? 0);
        if (w > 0 && r > 0) exVol += w * r;

        const bestW = Number(best.weight_kg ?? 0);
        const bestR = Number(best.reps ?? 0);
        if (w > bestW || (w === bestW && r > bestR)) {
          best = s;
        }
      }

      exVol = round1(exVol);
      sessionVol += exVol;

      exercises.push({
        exerciseName: meta?.name ?? "Ejercicio",
        muscleGroup: meta?.muscle_group ?? "general",
        equipment: meta?.equipment ?? null,
        setsCount: exSets.length,
        bestSet: {
          weightKg: best.weight_kg !== null ? Number(best.weight_kg) : null,
          reps: best.reps,
          durationSec: best.duration_sec,
          rir: best.rir,
        },
        totalVolumeKg: exVol,
      });
    }

    sessionVol = round1(sessionVol);
    totalGymSets += sets.length;
    totalGymVolumeKg = round1(totalGymVolumeKg + sessionVol);

    return {
      id: act.id,
      date: act.activity_date,
      title: act.title,
      durationMin: act.duration_min,
      rpe: act.rpe,
      loadSrpe: act.session_load ?? 0,
      totalSets: sets.length,
      totalVolumeKg: sessionVol,
      exercises,
      notes: act.notes,
    };
  });

  // ---- Bienestar y semáforo de tobillos ----
  const ankleCounts: Record<AnkleStatus, number> = { green: 0, yellow: 0, red: 0 };
  for (const w of input.wellnessLogs) {
    ankleCounts[w.ankle_status] = (ankleCounts[w.ankle_status] ?? 0) + 1;
  }

  let dominantAnkle: AnkleStatus | null = null;
  if (input.wellnessLogs.length > 0) {
    if (ankleCounts.red > 0) dominantAnkle = "red";
    else if (ankleCounts.yellow > 0) dominantAnkle = "yellow";
    else dominantAnkle = "green";
  }

  const logsWithWeight = input.wellnessLogs.filter(
    (w) => w.weight_kg !== null && w.weight_kg !== undefined
  );
  const latestWeightKg =
    logsWithWeight.length > 0
      ? Number(logsWithWeight[logsWithWeight.length - 1].weight_kg)
      : input.profile?.weight_kg !== null && input.profile?.weight_kg !== undefined
        ? Number(input.profile.weight_kg)
        : null;

  const wellnessNotes = input.wellnessLogs
    .filter((w) => w.notes && w.notes.trim().length > 0)
    .map((w) => ({
      date: w.log_date,
      ankleStatus: ANKLE_STATUS_CONFIG[w.ankle_status].label,
      note: (w.notes as string).trim(),
    }));

  // ---- Alertas y contexto automático para el Coach IA ----
  const alerts: string[] = [];
  if (ankleCounts.red > 0) {
    alerts.push(
      `Tobillos en ROJO durante ${ankleCounts.red} día(s): priorizar descarga de impacto (ciclismo/natación) y evaluar progresión de carrera.`
    );
  } else if (ankleCounts.yellow > 0) {
    alerts.push(
      `Tobillos en AMARILLO durante ${ankleCounts.yellow} día(s): vigilar volumen de impacto y terreno en carrera.`
    );
  }
  const avgSleep = avgOf(input.wellnessLogs.map((w) => (w.sleep_hours !== null ? Number(w.sleep_hours) : null)));
  if (avgSleep !== null && avgSleep < 6.5) {
    alerts.push(`Sueño promedio bajo (${avgSleep} h/noche): considerar ajuste de intensidad.`);
  }
  const avgFatigue = avgOf(input.wellnessLogs.map((w) => w.fatigue));
  if (avgFatigue !== null && avgFatigue >= 7) {
    alerts.push(`Fatiga subjetiva elevada (${avgFatigue}/10).`);
  }
  if (compliancePct !== null && compliancePct < 75) {
    alerts.push(`Cumplimiento del plan por debajo del 75% (${compliancePct}%).`);
  }
  if (alerts.length === 0) {
    alerts.push("Semana sin banderas rojas de tobillos ni fatiga crítica registrada.");
  }

  const questionsForCoach = [
    "Con base en el cumplimiento, la carga sRPE y el estado del semáforo de tobillos, ¿cómo debemos ajustar el volumen e intensidad de la próxima semana?",
    "¿La distribución entre Carrera, Ciclismo, Natación y Gimnasio es coherente con la etapa actual hacia el 5150 Cartagena?",
    "¿Qué progresión concreta (series/peso/RIR o bloques aeróbicos) recomiendas para los próximos 7 días?",
  ];

  const zoneLabels: Record<string, string> = {
    run: "Carrera",
    bike: "Ciclismo",
    swim: "Natación",
  };
  const zonesSummary = (["run", "bike", "swim"] as const).map((d) => {
    const z = input.trainingZones.find((t) => t.discipline === d);
    const calibrated = Boolean(z && Array.isArray(z.zones) && z.zones.some((e) => e.metric_range || e.hr_range || e.rpe_range));
    return {
      discipline: zoneLabels[d],
      status: calibrated ? ("calibrated" as const) : ("pending" as const),
      statusLabel: calibrated ? "Calibradas" : "Pendiente de prueba física",
      calibrationTest: z?.calibration_test ?? null,
      calibrationDate: z?.calibration_date ?? null,
      hrMax: z?.hr_max ?? null,
      hrRest: z?.hr_rest ?? null,
      notes: z?.notes ?? null,
      entries: calibrated && z ? z.zones : [],
    };
  });

  const plannedVsActual = buildPlannedVsActualWeek(
    input.completedActivities,
    input.plannedSessions
  );

  return {
    week: {
      startISO: input.weekStartISO,
      endISO: input.weekEndISO,
      generatedOnISO: input.todayISO,
    },
    athlete: {
      name: input.profile?.full_name ?? null,
      weightKg: latestWeightKg,
      targetRaceName: raceName,
      targetRaceDate: raceDate,
      daysToRace,
      activePhase,
    },
    plannedVsActual,
    compliance: {
      plannedTotal: actionablePlanned.length,
      completed: completedCount,
      partial: partialCount,
      skipped: skippedCount,
      pending: pendingCount,
      rescheduled: rescheduledCount,
      restDaysPlanned,
      compliancePct,
      sessions: input.plannedSessions.map((s) => ({
        date: s.scheduled_date,
        discipline: DISCIPLINE_CONFIG[s.discipline].label,
        title: s.title,
        targetDurationMin: s.target_duration_min,
        targetDistanceKm: s.target_distance_km !== null ? Number(s.target_distance_km) : null,
        targetRpe: s.target_rpe,
        status: SESSION_STATUS_CONFIG[s.status].label,
        notes: s.notes,
      })),
    },
    trainingLoadAndVolume: {
      totalSessions: parents.length,
      totalDurationMin,
      totalDurationFormatted: formatMinutes(totalDur.minutes, totalDur.extraSec),
      totalLoadSrpe,
      run: {
        sessions: runActs.length,
        durationMin: runDuration,
        distanceKm: runDistance,
        elevationGainM: runElev,
        avgPaceFormatted: formatRunPaceFromSeconds(runDur.totalSeconds, runDistance),
      },
      bike: {
        sessions: bikeActs.length,
        durationMin: bikeDuration,
        distanceKm: bikeDistance,
        elevationGainM: bikeElev,
        byTypeKm,
      },
      swim: {
        sessions: swimActs.length,
        durationMin: swimDuration,
        distanceM: swimMeters,
        poolM,
        openWaterM,
      },
      gym: {
        sessions: gymParents.length,
        durationMin: gymParents.reduce((acc, a) => acc + a.duration_min, 0),
        totalSets: totalGymSets,
        totalVolumeKg: totalGymVolumeKg,
      },
      bricks: {
        sessions: brickParents.length,
        items: brickParents.map((b) => ({
          date: b.activity_date,
          title: b.title,
          durationMin: b.duration_min,
          rpe: b.rpe,
          loadSrpe: computeActivitySrpe(b),
          segments: (segmentsByParent.get(b.id) ?? []).map((seg) => ({
            discipline: DISCIPLINE_CONFIG[seg.discipline].label,
            durationMin: seg.duration_min,
            distanceKm: seg.distance_km !== null ? Number(seg.distance_km) : null,
          })),
        })),
      },
      activitiesLog: parents.map((a) => ({
        date: a.activity_date,
        discipline: DISCIPLINE_CONFIG[a.discipline].label,
        title: a.title,
        durationMin: a.duration_min,
        durationSec: a.duration_sec ?? null,
        distanceKm: a.distance_km !== null ? Number(a.distance_km) : null,
        avgSpeedKmh: a.avg_speed_kmh !== null ? Number(a.avg_speed_kmh) : null,
        avgCadence: a.avg_cadence ?? null,
        caloriesKcal: a.calories_kcal ?? null,
        resistanceLevel: a.resistance_level ?? null,
        rpe: a.rpe,
        loadSrpe: computeActivitySrpe(a),
        avgHr: a.avg_hr,
        notes: a.notes,
      })),
    },
    strength: {
      sessionsCount: gymSessions.length,
      totalSets: totalGymSets,
      totalVolumeKg: totalGymVolumeKg,
      sessions: gymSessions,
    },
    wellness: {
      daysLogged: input.wellnessLogs.length,
      avgSleepHours: avgSleep,
      avgSleepQuality: avgOf(input.wellnessLogs.map((w) => w.sleep_quality)),
      avgFatigue,
      avgSoreness: avgOf(input.wellnessLogs.map((w) => w.soreness)),
      avgRestingHr: avgOf(input.wellnessLogs.map((w) => w.resting_hr)),
      latestWeightKg,
      ankleCounts,
      dominantAnkleStatus: dominantAnkle,
      notes: wellnessNotes,
    },
    zones: zonesSummary,
    activeAlerts: input.activeAlerts.map((a) => ({
      severity: a.severity === "critical" ? "crítica" : "preventiva",
      title: a.title,
      message: a.message,
    })),
    coachContext: {
      alerts,
      questionsForCoach,
    },
  };
}

export function buildWeeklyReportJson(data: WeeklyReportSummary): WeeklyReportSummary {
  return data;
}

export function buildWeeklyReportMarkdown(data: WeeklyReportSummary): string {
  const {
    week,
    athlete,
    plannedVsActual: pva,
    compliance,
    trainingLoadAndVolume: vol,
    strength,
    wellness,
    coachContext,
  } = data;
  const lines: string[] = [];

  lines.push(
    `# Reporte Semanal 5150 — ${formatShortDateES(week.startISO)} al ${formatShortDateES(week.endISO)} (${week.startISO} → ${week.endISO})`
  );
  lines.push("");
  lines.push("## 1. Contexto del Atleta y Etapa");
  lines.push(`- **Objetivo principal:** ${athlete.targetRaceName} (${athlete.targetRaceDate} · faltan **${athlete.daysToRace} días**)`);
  if (athlete.name) lines.push(`- **Atleta:** ${athlete.name}`);
  if (athlete.weightKg !== null) lines.push(`- **Peso actual:** ${athlete.weightKg} kg`);
  if (athlete.activePhase) {
    lines.push(
      `- **Etapa activa:** Etapa ${athlete.activePhase.order} — ${athlete.activePhase.name} (${athlete.activePhase.startDate} a ${athlete.activePhase.endDate})`
    );
    if (athlete.activePhase.objective) {
      lines.push(`- **Foco de la etapa:** ${athlete.activePhase.objective}`);
    }
  }

  lines.push("");
  lines.push("## 2. Cumplimiento del Plan Semanal (Planificado vs. Real)");
  lines.push(
    `- **Cumplimiento de sesiones:** ${compliance.compliancePct !== null ? `**${compliance.compliancePct}%**` : "— (sin sesiones planificadas)"} (${compliance.completed} completadas, ${compliance.partial} parciales, ${compliance.skipped} omitidas, ${compliance.pending} pendientes de ${compliance.plannedTotal} sesiones activas${compliance.restDaysPlanned > 0 ? ` · ${compliance.restDaysPlanned} día(s) de descanso` : ""} · ${pva.actualActivitiesCount} actividades registradas)`
  );
  lines.push(
    `- **Tiempo total (Real vs. Planificado):** ${formatMinutes(pva.actualMinutes, pva.actualSecondsRemainder)} / ${formatMinutes(pva.plannedMinutes)} (${pva.durationCompliancePct !== null ? `**${pva.durationCompliancePct}%**` : "—"})`
  );
  lines.push(
    `- **Distancia total (Real vs. Planificada):** ${formatDistanceKm(pva.actualDistanceKm)} / ${formatDistanceKm(pva.plannedDistanceKm)} (${pva.distanceCompliancePct !== null ? `**${pva.distanceCompliancePct}%**` : "—"})`
  );
  lines.push(
    `- **Carga sRPE (Real vs. Planificada):** ${pva.actualLoadSrpe} UA / ${pva.plannedLoadSrpe} UA (${pva.loadCompliancePct !== null ? `**${pva.loadCompliancePct}%**` : "—"})`
  );
  lines.push(
    `- **Desglose Planificado vs. Real por disciplina:**`
  );
  for (const key of ["bike", "run", "swim", "gym", "brick"] as const) {
    const r = pva.byDiscipline[key];
    if (r.plannedSessions === 0 && r.actualActivitiesCount === 0) continue;
    const distPart =
      r.unit === "sesiones"
        ? ""
        : r.unit === "km"
          ? ` · Distancia ${r.actualDistance.toFixed(2)}/${r.plannedDistance.toFixed(2)} km`
          : ` · Distancia ${r.actualDistance}/${r.plannedDistance} ${r.unit}`;
    lines.push(
      `  - **${r.label}:** ${r.completedPlanSessions}/${r.plannedSessions} plan. (${r.actualActivitiesCount} reg.) · Tiempo ${formatMinutes(r.actualMinutes, r.actualSecondsRemainder)}/${formatMinutes(r.plannedMinutes)}${distPart} · Cumplimiento: **${r.compliancePct !== null ? `${r.compliancePct}%` : "—"}**`
    );
  }
  if (pva.evolutionPro.sessionsCount > 0) {
    const evo = pva.evolutionPro;
    lines.push(
      `- **Ciclismo Indoor (Consola Evolution Pro):** ${evo.sessionsCount} sesión(es) · ${formatDistanceKm(evo.distanceKm)} · Tiempo ${formatMinutes(evo.durationMin, evo.durationSecRemainder)}${evo.avgCadenceRpm !== null ? ` · RPM prom. ${evo.avgCadenceRpm}` : ""}${evo.avgSpeedKmh !== null ? ` · Vel. prom. ${evo.avgSpeedKmh} km/h` : ""}${evo.totalCaloriesKcal > 0 ? ` · ${evo.totalCaloriesKcal} kcal` : ""}${evo.latestResistanceLevel ? ` · Resistencia ${evo.latestResistanceLevel}` : ""}`
    );
  }
  if (compliance.sessions.length > 0) {
    lines.push("");
    for (const s of compliance.sessions) {
      const targets = [
        s.targetDurationMin ? `${s.targetDurationMin} min` : null,
        s.targetDistanceKm ? formatDistanceKm(s.targetDistanceKm) : null,
        s.targetRpe ? `RPE ${s.targetRpe}` : null,
      ]
        .filter(Boolean)
        .join(" · ");
      lines.push(
        `  - \`${s.date}\` **[${s.status}]** ${s.discipline} — ${s.title}${targets ? ` (${targets})` : ""}${s.notes ? ` — _${s.notes}_` : ""}`
      );
    }
  }

  lines.push("");
  lines.push("## 3. Carga Estimada (sRPE) y Volumen por Disciplina");
  lines.push(`- **Sesiones registradas:** ${vol.totalSessions}`);
  lines.push(`- **Tiempo total:** ${vol.totalDurationFormatted} (${vol.totalDurationMin} min)`);
  lines.push(`- **Carga estimada total (sRPE = RPE × min):** ${vol.totalLoadSrpe} UA`);
  lines.push(
    `- **Carrera:** ${formatDistanceKm(vol.run.distanceKm)} en ${vol.run.sessions} sesión(es) (${vol.run.durationMin} min${vol.run.avgPaceFormatted ? ` · ritmo prom. ${vol.run.avgPaceFormatted}` : ""}${vol.run.elevationGainM > 0 ? ` · +${vol.run.elevationGainM} m` : ""})`
  );
  const bikeBreakdown = (Object.keys(vol.bike.byTypeKm) as BikeType[])
    .filter((k) => vol.bike.byTypeKm[k] > 0)
    .map((k) => `${BIKE_LABELS[k]}: ${formatDistanceKm(vol.bike.byTypeKm[k])}`)
    .join(", ");
  lines.push(
    `- **Ciclismo:** ${formatDistanceKm(vol.bike.distanceKm)} en ${vol.bike.sessions} sesión(es) (${vol.bike.durationMin} min${bikeBreakdown ? ` · ${bikeBreakdown}` : ""}${vol.bike.elevationGainM > 0 ? ` · +${vol.bike.elevationGainM} m` : ""})`
  );
  lines.push(
    `- **Natación:** ${vol.swim.distanceM} m en ${vol.swim.sessions} sesión(es) (${vol.swim.durationMin} min · Piscina: ${vol.swim.poolM} m / Aguas abiertas: ${vol.swim.openWaterM} m)`
  );
  lines.push(
    `- **Gimnasio:** ${vol.gym.sessions} sesión(es) (${vol.gym.durationMin} min · ${vol.gym.totalSets} series · ${vol.gym.totalVolumeKg} kg de volumen total)`
  );
  if (vol.bricks.sessions > 0) {
    lines.push(`- **Bricks (sin doble conteo en totales):** ${vol.bricks.sessions}`);
    for (const b of vol.bricks.items) {
      const segs = b.segments
        .map((s) => `${s.discipline} ${s.durationMin}m${s.distanceKm ? ` (${formatDistanceKm(s.distanceKm)})` : ""}`)
        .join(" → ");
      lines.push(
        `  - \`${b.date}\` ${b.title} (${b.durationMin} min · sRPE ${b.loadSrpe})${segs ? `: ${segs}` : ""}`
      );
    }
  }

  if (vol.activitiesLog.length > 0) {
    lines.push("");
    lines.push("### Detalle de Actividades Completadas");
    for (const a of vol.activitiesLog) {
      const durationLabel = formatDurationWithSeconds(a.durationMin, a.durationSec);
      const metrics = [
        durationLabel,
        a.distanceKm !== null ? formatDistanceKm(a.distanceKm) : null,
        a.avgSpeedKmh !== null ? `${a.avgSpeedKmh} km/h` : null,
        a.avgCadence !== null ? `Cadencia ${a.avgCadence}` : null,
        a.caloriesKcal !== null && a.caloriesKcal > 0
          ? `${a.caloriesKcal} kcal`
          : null,
        a.resistanceLevel ? `Resistencia ${a.resistanceLevel}` : null,
        a.rpe !== null ? `RPE ${a.rpe}` : null,
        `sRPE ${a.loadSrpe}`,
        a.avgHr !== null ? `FC ${a.avgHr} ppm` : null,
      ]
        .filter(Boolean)
        .join(" · ");
      lines.push(
        `- \`${a.date}\` **${a.discipline}** — ${a.title} (${metrics})${a.notes ? ` — _${a.notes}_` : ""}`
      );
    }
  }

  lines.push("");
  lines.push("## 4. Resumen de Fuerza (Gimnasio)");
  if (strength.sessions.length === 0) {
    lines.push("- Sin sesiones de gimnasio registradas en esta semana.");
  } else {
    for (const g of strength.sessions) {
      lines.push(
        `### \`${g.date}\` — ${g.title} (${g.durationMin} min · ${g.totalSets} series · ${g.totalVolumeKg} kg${g.rpe !== null ? ` · RPE ${g.rpe}` : ""})`
      );
      for (const ex of g.exercises) {
        const bestParts: string[] = [];
        if (ex.bestSet.weightKg !== null && ex.bestSet.reps !== null) {
          bestParts.push(`mejor serie: ${ex.bestSet.weightKg} kg × ${ex.bestSet.reps} reps`);
        } else if (ex.bestSet.reps !== null) {
          bestParts.push(`mejor serie: ${ex.bestSet.reps} reps`);
        } else if (ex.bestSet.durationSec !== null) {
          bestParts.push(`mejor serie: ${ex.bestSet.durationSec} s`);
        }
        if (ex.bestSet.rir !== null) bestParts.push(`RIR ${ex.bestSet.rir}`);
        lines.push(
          `- **${ex.exerciseName}** (${ex.muscleGroup}): ${ex.setsCount} series · ${bestParts.join(" · ") || "sin detalle"} · vol. ${ex.totalVolumeKg} kg`
        );
      }
      if (g.notes) lines.push(`- _Notas:_ ${g.notes}`);
    }
  }

  lines.push("");
  lines.push("## 5. Bienestar y Semáforo de Tobillos");
  if (wellness.daysLogged === 0) {
    lines.push("- Sin registros de bienestar diario en esta semana.");
  } else {
    lines.push(`- **Días registrados:** ${wellness.daysLogged} / 7`);
    lines.push(
      `- **Sueño promedio:** ${wellness.avgSleepHours !== null ? `${wellness.avgSleepHours} h` : "—"} (calidad ${wellness.avgSleepQuality !== null ? `${wellness.avgSleepQuality}/5` : "—"})`
    );
    lines.push(
      `- **Fatiga promedio:** ${wellness.avgFatigue !== null ? `${wellness.avgFatigue}/10` : "—"} · **Dolor muscular:** ${wellness.avgSoreness !== null ? `${wellness.avgSoreness}/10` : "—"}${wellness.avgRestingHr !== null ? ` · **FC reposo:** ${wellness.avgRestingHr} ppm` : ""}`
    );
    lines.push(
      `- **Semáforo de tobillos:** Verde ${wellness.ankleCounts.green}d · Amarillo ${wellness.ankleCounts.yellow}d · Rojo ${wellness.ankleCounts.red}d`
    );
    if (wellness.notes.length > 0) {
      lines.push("- **Notas de bienestar:**");
      for (const n of wellness.notes) {
        lines.push(`  - \`${n.date}\` (${n.ankleStatus}): ${n.note}`);
      }
    }
  }

  lines.push("");
  lines.push("## 6. Zonas de Entrenamiento");
  for (const z of data.zones) {
    if (z.status === "pending") {
      lines.push(`- **${z.discipline}:** Pendiente de prueba física (entrenar por RPE y sensaciones)`);
      continue;
    }
    const meta = [
      z.calibrationTest ? `prueba: ${z.calibrationTest}` : null,
      z.calibrationDate ? `fecha: ${z.calibrationDate}` : null,
      z.hrMax !== null ? `FC máx ${z.hrMax}` : null,
      z.hrRest !== null ? `FC reposo ${z.hrRest}` : null,
    ]
      .filter(Boolean)
      .join(" · ");
    lines.push(`- **${z.discipline}:** Calibradas${meta ? ` (${meta})` : ""}`);
    for (const e of z.entries) {
      const parts = [e.metric_range, e.hr_range ? `FC ${e.hr_range}` : "", e.rpe_range ? `RPE ${e.rpe_range}` : ""]
        .filter(Boolean)
        .join(" · ");
      lines.push(`  - ${e.zone} ${e.name || ""}: ${parts || "—"}${e.purpose ? ` — ${e.purpose}` : ""}`);
    }
  }

  lines.push("");
  lines.push("## 7. Alertas Activas de Carga, Fatiga y Tobillos");
  if (data.activeAlerts.length === 0) {
    lines.push("- Sin alertas activas.");
  } else {
    for (const a of data.activeAlerts) {
      lines.push(`- **${a.title}** (${a.severity}): ${a.message}`);
    }
  }

  lines.push("");
  lines.push("## 8. Contexto para Ajuste de la Próxima Semana (Prompt Coach IA)");
  for (const alert of coachContext.alerts) {
    lines.push(`- **Observación:** ${alert}`);
  }
  lines.push("");
  lines.push("**Solicitudes al Coach IA:**");
  coachContext.questionsForCoach.forEach((q, idx) => {
    lines.push(`${idx + 1}. ${q}`);
  });

  lines.push("");
  lines.push("## 9. Formato de Respuesta Requerido");
  lines.push(
    "Devuelve la propuesta de la próxima semana **únicamente** como JSON con este formato exacto (compatible con el importador de /calendar). Usa `null` cuando un campo no aplique:"
  );
  lines.push("");
  lines.push("```json");
  lines.push(PLAN_JSON_EXAMPLE);
  lines.push("```");
  lines.push("");
  lines.push(
    "Campos: `scheduled_date` (YYYY-MM-DD), `scheduled_time` (HH:MM o null), `discipline` (run|bike|swim|gym|brick|rest), `title`, `target_duration_min`, `target_distance_km`, `target_rpe` (1-10) y `notes`. Recuerda: toda modificación al calendario requiere revisión y confirmación del atleta antes de guardarse."
  );

  return lines.join("\n") + "\n";
}
