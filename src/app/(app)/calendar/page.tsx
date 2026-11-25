import * as React from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { sql } from "@/lib/db";
import { getAuthenticatedUser } from "@/lib/session";
import { CalendarView } from "@/components/calendar/CalendarView";
import { addDays, parseISODate, toISODate } from "@/lib/date-utils";
import { getTodayISO } from "@/lib/today";
import { calculateTrainingStreak } from "@/lib/streak-calculator";
import type {
  CompletedActivity,
  PlannedSession,
  TrainingPhase,
} from "@/types/database";

export const metadata: Metadata = {
  title: "Calendario",
};

function CalendarSkeleton() {
  return (
    <div className="space-y-5 animate-pulse">
      <div className="flex items-center justify-between border-b border-border pb-4">
        <div className="flex items-center gap-3">
          <div className="size-10 rounded-xl bg-muted" />
          <div className="space-y-1.5">
            <div className="h-5 w-32 rounded bg-muted" />
            <div className="h-3.5 w-48 rounded bg-muted" />
          </div>
        </div>
        <div className="h-10 w-36 rounded-lg bg-muted" />
      </div>
      <div className="h-16 rounded-xl bg-muted/60" />
      <div className="h-24 rounded-xl bg-muted/60" />
      <div className="space-y-3">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-24 rounded-xl bg-muted/50" />
        ))}
      </div>
    </div>
  );
}

async function CalendarContent() {
  await connection();

  const todayISO = getTodayISO();
  const historyFromISO = toISODate(addDays(parseISODate(todayISO), -89));

  let phases: TrainingPhase[] = [];
  let sessions: PlannedSession[] = [];
  let completedActivities: Array<
    Pick<CompletedActivity, "id" | "activity_date" | "planned_session_id">
  > = [];
  let notionConnected = false;

  try {
    const user = await getAuthenticatedUser();
    if (user) {
      const [phasesRows, sessionsRows, activitiesRows, notionRows] =
        await Promise.all([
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
            order by scheduled_date asc, scheduled_time asc nulls last
          `,
          sql<
            Pick<CompletedActivity, "id" | "activity_date" | "planned_session_id">[]
          >`
            select id, activity_date, planned_session_id
            from public.completed_activities
            where user_id = ${user.id}
              and activity_date >= ${historyFromISO}
              and activity_date <= ${todayISO}
          `,
          sql<{ id: string }[]>`
            select id
            from public.integration_connections
            where user_id = ${user.id}
              and provider = 'notion'
            limit 1
          `,
        ]);

      phases = phasesRows;
      sessions = sessionsRows;
      completedActivities = activitiesRows;
      notionConnected = notionRows.length > 0;
    }
  } catch (err) {
    console.error("[calendar] PostgreSQL query error:", err);
  }

  const streak = calculateTrainingStreak({
    plannedSessions: sessions,
    completedActivities,
    todayISO,
  });

  return (
    <CalendarView
      initialPhases={phases}
      initialSessions={sessions}
      initialTodayISO={todayISO}
      notionConnected={notionConnected}
      initialStreak={streak}
      completedActivities={completedActivities}
    />
  );
}

export default function CalendarPage() {
  return (
    <React.Suspense fallback={<CalendarSkeleton />}>
      <CalendarContent />
    </React.Suspense>
  );
}
