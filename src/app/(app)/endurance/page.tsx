import * as React from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { addDays, toISODate } from "@/lib/date-utils";
import { EnduranceView } from "@/components/endurance/EnduranceView";
import { isStravaConfigured } from "@/lib/strava";
import type { EnduranceActivityWithSegments } from "@/app/(app)/endurance/actions";
import type { CompletedActivity, PlannedSession } from "@/types/database";

export const metadata: Metadata = {
  title: "Resistencia",
};

function EnduranceSkeleton() {
  return (
    <div className="space-y-5 animate-pulse">
      <div className="flex items-center gap-3 border-b border-border pb-4">
        <div className="size-10 rounded-xl bg-muted" />
        <div className="space-y-1.5">
          <div className="h-5 w-32 rounded bg-muted" />
          <div className="h-3.5 w-60 rounded bg-muted" />
        </div>
      </div>
      <div className="grid grid-cols-4 gap-2">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-11 rounded-xl bg-muted/60" />
        ))}
      </div>
      <div className="h-64 rounded-xl bg-muted/50" />
    </div>
  );
}

async function EnduranceContent() {
  await connection();

  const today = new Date();
  const todayISO = toISODate(today);
  const weekStartISO = toISODate(addDays(today, -3));
  const weekEndISO = toISODate(addDays(today, 7));

  let history: EnduranceActivityWithSegments[] = [];
  let weeklyPlannedSessions: PlannedSession[] = [];
  let stravaConnected = false;
  const stravaConfigured = isStravaConfigured();

  if (
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  ) {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (user) {
      const [parentsRes, plannedRes, stravaRes] = await Promise.all([
        supabase
          .from("completed_activities")
          .select("*")
          .eq("user_id", user.id)
          .in("discipline", ["run", "bike", "swim", "brick"])
          .is("parent_brick_id", null)
          .order("activity_date", { ascending: false })
          .order("created_at", { ascending: false })
          .limit(20),
        supabase
          .from("planned_sessions")
          .select("*")
          .eq("user_id", user.id)
          .in("discipline", ["run", "bike", "swim", "brick"])
          .neq("status", "completed")
          .gte("scheduled_date", weekStartISO)
          .lte("scheduled_date", weekEndISO)
          .order("scheduled_date", { ascending: true }),
        // Solo existencia: nunca se leen los tokens
        supabase
          .from("integration_connections")
          .select("id")
          .eq("user_id", user.id)
          .eq("provider", "strava")
          .maybeSingle(),
      ]);
      stravaConnected = Boolean(stravaRes.data);

      const parents = (parentsRes.data as CompletedActivity[] | null) ?? [];
      weeklyPlannedSessions =
        (plannedRes.data as PlannedSession[] | null) ?? [];

      const brickIds = parents
        .filter((a) => a.discipline === "brick")
        .map((a) => a.id);

      const segmentsByParent = new Map<string, CompletedActivity[]>();
      if (brickIds.length > 0) {
        const { data: segmentsData } = await supabase
          .from("completed_activities")
          .select("*")
          .eq("user_id", user.id)
          .in("parent_brick_id", brickIds)
          .order("created_at", { ascending: true });

        for (const seg of (segmentsData as CompletedActivity[] | null) ?? []) {
          if (!seg.parent_brick_id) continue;
          const list = segmentsByParent.get(seg.parent_brick_id) ?? [];
          list.push(seg);
          segmentsByParent.set(seg.parent_brick_id, list);
        }
      }

      history = parents.map((act) => ({
        ...act,
        segments: segmentsByParent.get(act.id) ?? [],
      }));
    }
  }

  return (
    <EnduranceView
      initialHistory={history}
      weeklyPlannedSessions={weeklyPlannedSessions}
      initialTodayISO={todayISO}
      stravaConfigured={stravaConfigured}
      stravaConnected={stravaConnected}
    />
  );
}

export default function EndurancePage() {
  return (
    <React.Suspense fallback={<EnduranceSkeleton />}>
      <EnduranceContent />
    </React.Suspense>
  );
}
