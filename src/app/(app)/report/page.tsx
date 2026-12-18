import * as React from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { sql } from "@/lib/db";
import { getAuthenticatedUser } from "@/lib/session";
import { shouldUseSupabaseRest, supabaseRestSelect } from "@/lib/supabase";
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

  try {
    const user = await getAuthenticatedUser();
    if (user) {
      const alertFromISO = toISODate(addDays(todayDate, -55));
      if (shouldUseSupabaseRest()) {
        const serverOpts = { useServiceRole: true } as const;
        const [
          pRes,
          phRes,
          plRes,
          acRes,
          exRes,
          weRes,
          zoRes,
          alAcRes,
          alWeRes,
        ] = await Promise.all([
          supabaseRestSelect<
            Pick<Profile, "full_name" | "target_race_name" | "target_race_date" | "weight_kg">
          >(
            "profiles",
            `select=full_name,target_race_name,target_race_date,weight_kg&id=eq.${user.id}&limit=1`,
            serverOpts
          ),
          supabaseRestSelect<TrainingPhase>(
            "training_phases",
            `select=*&user_id=eq.${user.id}&order=phase_order.asc`,
            serverOpts
          ),
          supabaseRestSelect<PlannedSession>(
            "planned_sessions",
            `select=*&user_id=eq.${user.id}&scheduled_date=gte.${weekStartISO}&scheduled_date=lte.${weekEndISO}&order=scheduled_date.asc,scheduled_time.asc.nullslast`,
            serverOpts
          ),
          supabaseRestSelect<CompletedActivity>(
            "completed_activities",
            `select=*&user_id=eq.${user.id}&activity_date=gte.${weekStartISO}&activity_date=lte.${weekEndISO}&order=activity_date.asc,created_at.asc`,
            serverOpts
          ),
          supabaseRestSelect<GymExercise>(
            "gym_exercises",
            `select=*&user_id=eq.${user.id}`,
            serverOpts
          ),
          supabaseRestSelect<DailyWellness>(
            "daily_wellness",
            `select=*&user_id=eq.${user.id}&log_date=gte.${weekStartISO}&log_date=lte.${weekEndISO}&order=log_date.asc`,
            serverOpts
          ),
          supabaseRestSelect<TrainingZone>(
            "training_zones",
            `select=*&user_id=eq.${user.id}`,
            serverOpts
          ),
          supabaseRestSelect<CompletedActivity>(
            "completed_activities",
            `select=*&user_id=eq.${user.id}&activity_date=gte.${alertFromISO}&activity_date=lte.${todayISO}`,
            serverOpts
          ),
          supabaseRestSelect<DailyWellness>(
            "daily_wellness",
            `select=*&user_id=eq.${user.id}&order=log_date.desc&limit=7`,
            serverOpts
          ),
        ]);

        profile = pRes.ok ? pRes.data[0] ?? null : null;
        phases = phRes.ok ? phRes.data : [];
        plannedSessions = plRes.ok ? plRes.data : [];
        completedActivities = acRes.ok ? acRes.data : [];
        gymExercises = exRes.ok ? exRes.data : [];
        wellnessLogs = weRes.ok ? weRes.data : [];
        trainingZones = zoRes.ok ? zoRes.data : [];
        alertActivities = alAcRes.ok ? alAcRes.data : [];
        alertWellness = alWeRes.ok ? alWeRes.data : [];

        const gymActivityIds = completedActivities
          .filter((a) => a.discipline === "gym")
          .map((a) => a.id);

        if (gymActivityIds.length > 0) {
          const stRes = await supabaseRestSelect<StrengthSet>(
            "strength_sets",
            `select=*&user_id=eq.${user.id}&activity_id=in.(${gymActivityIds.join(",")})&order=set_number.asc`,
            serverOpts
          );
          strengthSets = stRes.ok ? stRes.data : [];
        }
      } else {
        const [
          profileRows,
          phasesRows,
          plannedRows,
          activitiesRows,
          exercisesRows,
          wellnessRows,
          zonesRows,
          alertActsRows,
          alertWellRows,
        ] = await Promise.all([
          sql<
            Pick<
              Profile,
              "full_name" | "target_race_name" | "target_race_date" | "weight_kg"
            >[]
          >`
            select full_name, target_race_name, target_race_date, weight_kg
            from public.profiles
            where id = ${user.id}
            limit 1
          `,
          sql<TrainingPhase[]>`
            select *
            from public.training_phases
            where user_id = ${user.id}
            order by phase_order asc
          `,
          sql<PlannedSession[]>`
            select *
            from public.planned_sessions
            where user_id = ${user.id}
              and scheduled_date >= ${weekStartISO}
              and scheduled_date <= ${weekEndISO}
            order by scheduled_date asc, scheduled_time asc nulls last
          `,
          sql<CompletedActivity[]>`
            select *
            from public.completed_activities
            where user_id = ${user.id}
              and activity_date >= ${weekStartISO}
              and activity_date <= ${weekEndISO}
            order by activity_date asc, created_at asc
          `,
          sql<GymExercise[]>`
            select *
            from public.gym_exercises
            where user_id = ${user.id}
          `,
          sql<DailyWellness[]>`
            select *
            from public.daily_wellness
            where user_id = ${user.id}
              and log_date >= ${weekStartISO}
              and log_date <= ${weekEndISO}
            order by log_date asc
          `,
          sql<TrainingZone[]>`
            select *
            from public.training_zones
            where user_id = ${user.id}
          `,
          sql<CompletedActivity[]>`
            select *
            from public.completed_activities
            where user_id = ${user.id}
              and activity_date >= ${alertFromISO}
              and activity_date <= ${todayISO}
          `,
          sql<DailyWellness[]>`
            select *
            from public.daily_wellness
            where user_id = ${user.id}
            order by log_date desc
            limit 7
          `,
        ]);

        profile = profileRows[0] ?? null;
        phases = phasesRows;
        plannedSessions = plannedRows;
        completedActivities = activitiesRows;
        gymExercises = exercisesRows;
        wellnessLogs = wellnessRows;
        trainingZones = zonesRows;
        alertActivities = alertActsRows;
        alertWellness = alertWellRows;

        const gymActivityIds = completedActivities
          .filter((a) => a.discipline === "gym")
          .map((a) => a.id);

        if (gymActivityIds.length > 0) {
          strengthSets = await sql<StrengthSet[]>`
            select *
            from public.strength_sets
            where user_id = ${user.id}
              and activity_id in ${sql(gymActivityIds)}
            order by set_number asc
          `;
        }
      }
    }
  } catch (err) {
    console.error("[report] PostgreSQL query error:", err);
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
