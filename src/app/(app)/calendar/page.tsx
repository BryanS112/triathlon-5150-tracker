import * as React from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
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

  if (
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  ) {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (user) {
      const [phasesRes, sessionsRes, activitiesRes, notionRes] =
        await Promise.all([
          supabase
            .from("training_phases")
            .select("*")
            .eq("user_id", user.id)
            .order("phase_order", { ascending: true }),
          supabase
            .from("planned_sessions")
            .select("*")
            .eq("user_id", user.id)
            .order("scheduled_date", { ascending: true })
            .order("scheduled_time", { ascending: true, nullsFirst: false }),
          supabase
            .from("completed_activities")
            .select("id, activity_date, planned_session_id")
            .eq("user_id", user.id)
            .gte("activity_date", historyFromISO)
            .lte("activity_date", todayISO),
          // Solo existencia: nunca se leen los tokens
          supabase
            .from("integration_connections")
            .select("id")
            .eq("user_id", user.id)
            .eq("provider", "notion")
            .maybeSingle(),
        ]);
      notionConnected = Boolean(notionRes.data);

      phases = (phasesRes.data as TrainingPhase[] | null) ?? [];
      sessions = (sessionsRes.data as PlannedSession[] | null) ?? [];
      completedActivities =
        (activitiesRes.data as Array<
          Pick<CompletedActivity, "id" | "activity_date" | "planned_session_id">
        > | null) ?? [];
    }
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
