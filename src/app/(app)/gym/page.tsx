import * as React from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { addDays, toISODate } from "@/lib/date-utils";
import { GymView } from "@/components/gym/GymView";
import type { GymActivityWithSets } from "@/app/(app)/gym/actions";
import type {
  CompletedActivity,
  GymExercise,
  PlannedSession,
  StrengthSet,
} from "@/types/database";

export const metadata: Metadata = {
  title: "Gimnasio",
};

function GymSkeleton() {
  return (
    <div className="space-y-5 animate-pulse">
      <div className="flex items-center gap-3 border-b border-border pb-4">
        <div className="size-10 rounded-xl bg-muted" />
        <div className="space-y-1.5">
          <div className="h-5 w-32 rounded bg-muted" />
          <div className="h-3.5 w-56 rounded bg-muted" />
        </div>
      </div>
      <div className="h-16 rounded-xl bg-muted/60" />
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="h-20 rounded-xl bg-muted/50" />
        ))}
      </div>
      <div className="h-40 rounded-xl bg-muted/50" />
    </div>
  );
}

async function GymContent() {
  await connection();

  const today = new Date();
  const todayISO = toISODate(today);
  const weekStartISO = toISODate(addDays(today, -3));
  const weekEndISO = toISODate(addDays(today, 7));

  let history: GymActivityWithSets[] = [];
  let weeklyPlannedGymSessions: PlannedSession[] = [];

  if (
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  ) {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (user) {
      const [activitiesRes, exercisesRes, plannedRes] = await Promise.all([
        supabase
          .from("completed_activities")
          .select("*")
          .eq("user_id", user.id)
          .eq("discipline", "gym")
          .order("activity_date", { ascending: false })
          .order("created_at", { ascending: false })
          .limit(15),
        supabase
          .from("gym_exercises")
          .select("*")
          .eq("user_id", user.id),
        supabase
          .from("planned_sessions")
          .select("*")
          .eq("user_id", user.id)
          .eq("discipline", "gym")
          .neq("status", "completed")
          .gte("scheduled_date", weekStartISO)
          .lte("scheduled_date", weekEndISO)
          .order("scheduled_date", { ascending: true }),
      ]);

      const activities =
        (activitiesRes.data as CompletedActivity[] | null) ?? [];
      const exercises = (exercisesRes.data as GymExercise[] | null) ?? [];
      weeklyPlannedGymSessions =
        (plannedRes.data as PlannedSession[] | null) ?? [];

      const exerciseMap = new Map<string, GymExercise>();
      for (const ex of exercises) {
        exerciseMap.set(ex.id, ex);
      }

      if (activities.length > 0) {
        const activityIds = activities.map((a) => a.id);
        const { data: setsData } = await supabase
          .from("strength_sets")
          .select("*")
          .eq("user_id", user.id)
          .in("activity_id", activityIds)
          .order("set_number", { ascending: true });

        const setsByActivity = new Map<string, GymActivityWithSets["sets"]>();
        for (const s of (setsData as StrengthSet[] | null) ?? []) {
          const ex = exerciseMap.get(s.exercise_id);
          const list = setsByActivity.get(s.activity_id) ?? [];
          list.push({
            ...s,
            exercise_name: ex?.name ?? "Ejercicio",
            muscle_group: ex?.muscle_group ?? "General",
          });
          setsByActivity.set(s.activity_id, list);
        }

        history = activities.map((act) => ({
          ...act,
          sets: setsByActivity.get(act.id) ?? [],
        }));
      }
    }
  }

  return (
    <GymView
      initialHistory={history}
      weeklyPlannedGymSessions={weeklyPlannedGymSessions}
      initialTodayISO={todayISO}
    />
  );
}

export default function GymPage() {
  return (
    <React.Suspense fallback={<GymSkeleton />}>
      <GymContent />
    </React.Suspense>
  );
}
