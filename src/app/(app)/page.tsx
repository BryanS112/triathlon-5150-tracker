import * as React from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { sql } from "@/lib/db";
import { getAuthenticatedUser } from "@/lib/session";
import { shouldUseSupabaseRest, supabaseRestSelect } from "@/lib/supabase";
import {
  addDays,
  getStartOfWeek,
  parseISODate,
  toISODate,
} from "@/lib/date-utils";
import { getTodayISO } from "@/lib/today";
import { buildDashboardMetrics } from "@/lib/dashboard-metrics";
import { calculateTrainingStreak } from "@/lib/streak-calculator";
import {
  computeRecoverySummary,
  formatLongDateES,
  getGreetingES,
} from "@/lib/recovery";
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

const FALLBACK_RACE_NAME = "Cartagena 5150";
const FALLBACK_RACE_DATE = "2027-09-05";

function DashboardSkeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="h-24 rounded-2xl bg-card" />
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="h-80 rounded-2xl bg-card lg:col-span-8" />
        <div className="h-80 rounded-2xl bg-card lg:col-span-4" />
      </div>
      <div className="h-24 rounded-2xl bg-card" />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="h-20 rounded-xl bg-card" />
        ))}
      </div>
    </div>
  );
}

async function DashboardContent() {
  await connection();

  const todayISO = getTodayISO();
  const today = parseISODate(todayISO);
  const tomorrowISO = toISODate(addDays(today, 1));
  const weekStart = getStartOfWeek(today);
  const weekStartISO = toISODate(weekStart);
  const upcomingDays = [1, 2, 3].map((n) => toISODate(addDays(today, n)));
  const plannedEndISO =
    toISODate(addDays(weekStart, 6)) > upcomingDays[2]
      ? toISODate(addDays(weekStart, 6))
      : upcomingDays[2];
  // 90 días hacia atrás para el motor de racha y las gráficas de 28/42 días
  const historyFromISO = toISODate(addDays(today, -89));

  let profile: Pick<
    Profile,
    "full_name" | "target_race_name" | "target_race_date"
  > | null = null;
  let phases: TrainingPhase[] = [];
  let activities: CompletedActivity[] = [];
  let planned: PlannedSession[] = [];
  let latestWellness: DailyWellness | null = null;
  let recentWellness: DailyWellness[] = [];

  try {
    const user = await getAuthenticatedUser();
    if (user) {
      if (shouldUseSupabaseRest()) {
        const serverOpts = { useServiceRole: true } as const;
        const [pRes, phRes, actRes, planRes, wellRes] = await Promise.all([
          supabaseRestSelect<
            Pick<Profile, "full_name" | "target_race_name" | "target_race_date">
          >(
            "profiles",
            `select=full_name,target_race_name,target_race_date&id=eq.${user.id}&limit=1`,
            serverOpts
          ),
          supabaseRestSelect<TrainingPhase>(
            "training_phases",
            `select=*&user_id=eq.${user.id}&order=phase_order.asc`,
            serverOpts
          ),
          supabaseRestSelect<CompletedActivity>(
            "completed_activities",
            `select=*&user_id=eq.${user.id}&activity_date=gte.${historyFromISO}&activity_date=lte.${todayISO}`,
            serverOpts
          ),
          supabaseRestSelect<PlannedSession>(
            "planned_sessions",
            `select=*&user_id=eq.${user.id}&scheduled_date=gte.${historyFromISO}&scheduled_date=lte.${plannedEndISO}&order=scheduled_date.asc,scheduled_time.asc.nullslast`,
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
        activities = actRes.ok ? actRes.data : [];
        planned = planRes.ok ? planRes.data : [];
        recentWellness = wellRes.ok ? wellRes.data : [];
        latestWellness = recentWellness[0] ?? null;
      } else {
        const [profileRows, phasesRows, activitiesRows, plannedRows, wellnessRows] =
          await Promise.all([
            sql<
              Pick<
                Profile,
                "full_name" | "target_race_name" | "target_race_date"
              >[]
            >`
              select full_name, target_race_name, target_race_date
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
    }
  } catch (err) {
    console.error("[dashboard] PostgreSQL query error:", err);
  }

  const fullName = profile?.full_name?.trim() || "Brayan Sandoval";
  const firstName = fullName.split(/\s+/)[0] || "Brayan";
  const raceName = profile?.target_race_name || FALLBACK_RACE_NAME;
  const raceDateISO = profile?.target_race_date || FALLBACK_RACE_DATE;
  const daysLeft = Math.round(
    (parseISODate(raceDateISO).getTime() - today.getTime()) / 86_400_000
  );

  const activePhase =
    phases.find((p) => p.start_date <= todayISO && p.end_date >= todayISO) ??
    null;

  const recovery = computeRecoverySummary(latestWellness);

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
  const tomorrowSessions = planned.filter(
    (p) => p.scheduled_date === tomorrowISO && p.status !== "rescheduled"
  );
  const upcoming = planned.filter(
    (p) => upcomingDays.includes(p.scheduled_date) && p.status !== "completed"
  );

  return (
    <div className="space-y-6">
      <RaceHero
        greeting={getGreetingES()}
        firstName={firstName}
        todayLongLabel={formatLongDateES(todayISO)}
        raceName={raceName}
        daysLeft={daysLeft}
        activePhase={activePhase}
        recoveryScore={recovery.score}
        recoverySubtitle={recovery.subtitle}
        recoveryOptimal={recovery.isOptimal}
      />

      <TodayBlock
        todaySessions={todaySessions}
        tomorrowSessions={tomorrowSessions}
        tomorrowISO={tomorrowISO}
        latestWellness={latestWellness}
        todayISO={todayISO}
      />

      <TrainingAlerts
        result={computeTrainingAlerts(activities, recentWellness, todayISO)}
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
