import * as React from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  addDays,
  getStartOfWeek,
  getWeekDays,
  getWeekHeaderLabel,
  parseISODate,
  toISODate,
} from "@/lib/date-utils";
import { getTodayISO } from "@/lib/today";
import {
  buildWeeklyReportJson,
  buildWeeklyReportMarkdown,
  compileWeeklyReportSummary,
} from "@/lib/weekly-report";
import { computeTrainingAlerts } from "@/lib/training-alerts";
import { ReportView } from "@/components/report/ReportView";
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

export const metadata: Metadata = {
  title: "Reporte IA",
};

const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

function ReportSkeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="flex items-center justify-between border-b border-border pb-4">
        <div className="flex items-center gap-3">
          <div className="size-10 rounded-xl bg-muted" />
          <div className="space-y-1.5">
            <div className="h-5 w-40 rounded bg-muted" />
            <div className="h-3.5 w-64 rounded bg-muted" />
          </div>
        </div>
        <div className="h-9 w-64 rounded-lg bg-muted/60" />
      </div>
      <div className="h-10 rounded-xl bg-muted/50" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-24 rounded-xl bg-muted/50" />
        ))}
      </div>
      <div className="h-96 rounded-xl bg-muted/40" />
    </div>
  );
}

async function ReportContent({
  searchParams,
}: {
  searchParams: Promise<{ week?: string }>;
}) {
  await connection();
  const params = await searchParams;

  const todayISO = getTodayISO();
  const todayDate = parseISODate(todayISO);
  const currentWeekStart = getStartOfWeek(todayDate);
  const currentWeekISO = toISODate(currentWeekStart);

  const requestedDate =
    params.week && ISO_DATE_REGEX.test(params.week)
      ? parseISODate(params.week)
      : todayDate;

  const weekStart = getStartOfWeek(requestedDate);
  const weekStartISO = toISODate(weekStart);
  const weekEndISO = toISODate(addDays(weekStart, 6));
  const prevWeekISO = toISODate(addDays(weekStart, -7));
  const nextWeekISO = toISODate(addDays(weekStart, 7));
  const weekLabel = getWeekHeaderLabel(getWeekDays(weekStart));

  let profile: Pick<
    Profile,
    "full_name" | "target_race_name" | "target_race_date" | "weight_kg"
  > | null = null;
  let phases: TrainingPhase[] = [];
  let plannedSessions: PlannedSession[] = [];
  let completedActivities: CompletedActivity[] = [];
  let strengthSets: StrengthSet[] = [];
  let gymExercises: GymExercise[] = [];
  let wellnessLogs: DailyWellness[] = [];
  let trainingZones: TrainingZone[] = [];
  let alertActivities: CompletedActivity[] = [];
  let alertWellness: DailyWellness[] = [];

  if (
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  ) {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (user) {
      const [
        profileRes,
        phasesRes,
        plannedRes,
        activitiesRes,
        exercisesRes,
        wellnessRes,
        zonesRes,
        alertActsRes,
        alertWellRes,
      ] = await Promise.all([
        supabase
          .from("profiles")
          .select("full_name, target_race_name, target_race_date, weight_kg")
          .eq("id", user.id)
          .maybeSingle(),
        supabase
          .from("training_phases")
          .select("*")
          .eq("user_id", user.id)
          .order("phase_order", { ascending: true }),
        supabase
          .from("planned_sessions")
          .select("*")
          .eq("user_id", user.id)
          .gte("scheduled_date", weekStartISO)
          .lte("scheduled_date", weekEndISO)
          .order("scheduled_date", { ascending: true })
          .order("scheduled_time", { ascending: true, nullsFirst: false }),
        supabase
          .from("completed_activities")
          .select("*")
          .eq("user_id", user.id)
          .gte("activity_date", weekStartISO)
          .lte("activity_date", weekEndISO)
          .order("activity_date", { ascending: true })
          .order("created_at", { ascending: true }),
        supabase.from("gym_exercises").select("*").eq("user_id", user.id),
        supabase
          .from("daily_wellness")
          .select("*")
          .eq("user_id", user.id)
          .gte("log_date", weekStartISO)
          .lte("log_date", weekEndISO)
          .order("log_date", { ascending: true }),
        supabase.from("training_zones").select("*").eq("user_id", user.id),
        // Datos recientes (hasta hoy) para las alertas activas
        supabase
          .from("completed_activities")
          .select("*")
          .eq("user_id", user.id)
          .gte("activity_date", toISODate(addDays(todayDate, -55)))
          .lte("activity_date", todayISO),
        supabase
          .from("daily_wellness")
          .select("*")
          .eq("user_id", user.id)
          .order("log_date", { ascending: false })
          .limit(7),
      ]);
      trainingZones = (zonesRes.data as TrainingZone[] | null) ?? [];
      alertActivities = (alertActsRes.data as CompletedActivity[] | null) ?? [];
      alertWellness = (alertWellRes.data as DailyWellness[] | null) ?? [];

      profile =
        (profileRes.data as Pick<
          Profile,
          "full_name" | "target_race_name" | "target_race_date" | "weight_kg"
        > | null) ?? null;
      phases = (phasesRes.data as TrainingPhase[] | null) ?? [];
      plannedSessions = (plannedRes.data as PlannedSession[] | null) ?? [];
      completedActivities =
        (activitiesRes.data as CompletedActivity[] | null) ?? [];
      gymExercises = (exercisesRes.data as GymExercise[] | null) ?? [];
      wellnessLogs = (wellnessRes.data as DailyWellness[] | null) ?? [];

      const gymActivityIds = completedActivities
        .filter((a) => a.discipline === "gym")
        .map((a) => a.id);

      if (gymActivityIds.length > 0) {
        const { data: setsData } = await supabase
          .from("strength_sets")
          .select("*")
          .eq("user_id", user.id)
          .in("activity_id", gymActivityIds)
          .order("set_number", { ascending: true });
        strengthSets = (setsData as StrengthSet[] | null) ?? [];
      }
    }
  }

  const summary = compileWeeklyReportSummary({
    weekStartISO,
    weekEndISO,
    todayISO,
    profile,
    phases,
    plannedSessions,
    completedActivities,
    strengthSets,
    gymExercises,
    wellnessLogs,
    trainingZones,
    activeAlerts: computeTrainingAlerts(alertActivities, alertWellness, todayISO).alerts,
  });

  const markdown = buildWeeklyReportMarkdown(summary);
  const jsonObj = buildWeeklyReportJson(summary);
  const jsonString = JSON.stringify(jsonObj, null, 2);

  return (
    <ReportView
      summary={summary}
      markdown={markdown}
      jsonString={jsonString}
      weekLabel={weekLabel}
      prevWeekISO={prevWeekISO}
      currentWeekISO={currentWeekISO}
      nextWeekISO={nextWeekISO}
      isCurrentWeek={weekStartISO === currentWeekISO}
    />
  );
}

export default function ReportPage({
  searchParams,
}: {
  searchParams: Promise<{ week?: string }>;
}) {
  return (
    <React.Suspense fallback={<ReportSkeleton />}>
      <ReportContent searchParams={searchParams} />
    </React.Suspense>
  );
}
