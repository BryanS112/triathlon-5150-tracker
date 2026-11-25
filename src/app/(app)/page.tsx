import * as React from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { sql } from "@/lib/db";
import { getAuthenticatedUser } from "@/lib/session";
import { DEFAULT_5150_PHASES } from "@/lib/constants";
import {
  addDays,
  formatShortDateES,
  getStartOfWeek,
  parseISODate,
  toISODate,
} from "@/lib/date-utils";
import { getTodayISO } from "@/lib/today";
import { buildDashboardMetrics } from "@/lib/dashboard-metrics";
import { calculateTrainingStreak } from "@/lib/streak-calculator";
import { RaceHero } from "@/components/dashboard/RaceHero";
import { TrainingAlerts } from "@/components/dashboard/TrainingAlerts";
import { computeTrainingAlerts } from "@/lib/training-alerts";
import { TodayBlock } from "@/components/dashboard/TodayBlock";
import { WeekKpis } from "@/components/dashboard/WeekKpis";
import { UpcomingSessions } from "@/components/dashboard/UpcomingSessions";
import {
  LoadTrendChart,
  WeeklyVolumeChart,
} from "@/components/dashboard/DashboardCharts";
import { StreakBadge } from "@/components/ui/StreakBadge";
import type {
  CompletedActivity,
  DailyWellness,
  PlannedSession,
  Profile,
  TrainingPhase,
} from "@/types/database";

export const metadata: Metadata = {
  title: "Dashboard",
};

const FALLBACK_RACE_NAME = "5150 Cartagena";
const FALLBACK_RACE_DATE = "2027-09-05";

function DashboardSkeleton() {
  return (
    <div className="space-y-5 animate-pulse">
      <div className="h-28 rounded-xl bg-muted/60" />
      <div className="h-24 rounded-xl bg-muted/50" />
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="h-44 rounded-xl bg-muted/50 lg:col-span-2" />
        <div className="h-44 rounded-xl bg-muted/50" />
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="h-20 rounded-xl bg-muted/40" />
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="h-72 rounded-xl bg-muted/50" />
        <div className="h-72 rounded-xl bg-muted/50" />
      </div>
    </div>
  );
}

async function DashboardContent() {
  await connection();

  const todayISO = getTodayISO();
  const today = parseISODate(todayISO);
  const weekStart = getStartOfWeek(today);
  const weekStartISO = toISODate(weekStart);
  const upcomingDays = [1, 2, 3].map((n) => toISODate(addDays(today, n)));
  const plannedEndISO =
    toISODate(addDays(weekStart, 6)) > upcomingDays[2]
      ? toISODate(addDays(weekStart, 6))
      : upcomingDays[2];
  // 90 días hacia atrás para el motor de racha y las gráficas de 28/42 días
  const historyFromISO = toISODate(addDays(today, -89));

  let profile: Pick<Profile, "target_race_name" | "target_race_date"> | null =
    null;
  let phases: TrainingPhase[] = [];
  let activities: CompletedActivity[] = [];
  let planned: PlannedSession[] = [];
  let latestWellness: DailyWellness | null = null;
  let recentWellness: DailyWellness[] = [];

  try {
    const user = await getAuthenticatedUser();
    if (user) {
      const [profileRows, phasesRows, activitiesRows, plannedRows, wellnessRows] =
        await Promise.all([
          sql<Pick<Profile, "target_race_name" | "target_race_date">[]>`
            select target_race_name, target_race_date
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
          sql<CompletedActivity[]>`
            select *
            from public.completed_activities
            where user_id = ${user.id}
              and activity_date >= ${historyFromISO}
              and activity_date <= ${todayISO}
          `,
          sql<PlannedSession[]>`
            select *
            from public.planned_sessions
            where user_id = ${user.id}
              and scheduled_date >= ${historyFromISO}
              and scheduled_date <= ${plannedEndISO}
            order by scheduled_date asc, scheduled_time asc nulls last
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
      activities = activitiesRows;
      planned = plannedRows;
      recentWellness = wellnessRows;
      latestWellness = recentWellness[0] ?? null;
    }
  } catch (err) {
    console.error("[dashboard] PostgreSQL query error:", err);
  }

  // Hero: cuenta regresiva y progreso
  const raceName = profile?.target_race_name || FALLBACK_RACE_NAME;
  const raceDateISO = profile?.target_race_date || FALLBACK_RACE_DATE;
  const msPerDay = 86_400_000;
  const daysLeft = Math.round(
    (parseISODate(raceDateISO).getTime() - today.getTime()) / msPerDay
  );

  const startISO = phases[0]?.start_date ?? DEFAULT_5150_PHASES[0].start_date;
  const totalDays = Math.max(
    1,
    Math.round(
      (parseISODate(raceDateISO).getTime() - parseISODate(startISO).getTime()) /
        msPerDay
    )
  );
  const elapsedDays = Math.round(
    (today.getTime() - parseISODate(startISO).getTime()) / msPerDay
  );
  const progressPct = Math.max(
    0,
    Math.min(100, Math.round((elapsedDays / totalDays) * 100))
  );

  const activePhase =
    phases.find((p) => p.start_date <= todayISO && p.end_date >= todayISO) ??
    null;

  const weekEndISO = toISODate(addDays(weekStart, 6));
  const metrics = buildDashboardMetrics(
    activities,
    planned.filter(
      (p) => p.scheduled_date >= weekStartISO && p.scheduled_date <= weekEndISO
    ),
    todayISO
  );

  const streak = calculateTrainingStreak({
    plannedSessions: planned,
    completedActivities: activities,
    todayISO,
    weekStartISO,
  });

  const todaySessions = planned.filter((p) => p.scheduled_date === todayISO);
  const upcoming = planned.filter(
    (p) => upcomingDays.includes(p.scheduled_date) && p.status !== "completed"
  );

  return (
    <div className="space-y-5">
      <RaceHero
        raceName={raceName}
        raceDateLabel={formatShortDateES(raceDateISO)}
        daysLeft={daysLeft}
        progressPct={progressPct}
        activePhase={activePhase}
        phasesCount={phases.length}
      />

      <StreakBadge
        variant="banner"
        showRuleNote
        currentStreak={streak.currentStreak}
        bestStreak={streak.bestStreak}
        weeklyPercentage={streak.weeklyPercentage}
        completedDaysThisWeek={streak.completedDaysThisWeek}
        scheduledDaysThisWeek={streak.scheduledDaysThisWeek}
      />

      <TrainingAlerts
        result={computeTrainingAlerts(activities, recentWellness, todayISO)}
      />

      <TodayBlock
        todaySessions={todaySessions}
        latestWellness={latestWellness}
        todayISO={todayISO}
      />

      <WeekKpis kpis={metrics.week} />

      <div className="grid gap-4 lg:grid-cols-2">
        <LoadTrendChart
          data={metrics.loadTrend}
          hasData={metrics.hasAnyActivity}
        />
        <WeeklyVolumeChart
          data={metrics.weeklyVolume}
          hasData={metrics.hasAnyActivity}
        />
      </div>

      <UpcomingSessions sessions={upcoming} days={upcomingDays} />
    </div>
  );
}

export default function DashboardPage() {
  return (
    <React.Suspense fallback={<DashboardSkeleton />}>
      <DashboardContent />
    </React.Suspense>
  );
}
