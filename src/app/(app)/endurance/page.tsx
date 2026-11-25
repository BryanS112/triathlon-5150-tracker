import * as React from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { sql } from "@/lib/db";
import { getAuthenticatedUser } from "@/lib/session";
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

  try {
    const user = await getAuthenticatedUser();
    if (user) {
      const [parents, plannedRows, stravaRows] = await Promise.all([
        sql<CompletedActivity[]>`
          select *
          from public.completed_activities
          where user_id = ${user.id}
            and discipline in ('run', 'bike', 'swim', 'brick')
            and parent_brick_id is null
          order by activity_date desc, created_at desc
          limit 20
        `,
        sql<PlannedSession[]>`
          select *
          from public.planned_sessions
          where user_id = ${user.id}
            and discipline in ('run', 'bike', 'swim', 'brick')
            and status != 'completed'
            and scheduled_date >= ${weekStartISO}
            and scheduled_date <= ${weekEndISO}
          order by scheduled_date asc
        `,
        sql<{ id: string }[]>`
          select id
          from public.integration_connections
          where user_id = ${user.id}
            and provider = 'strava'
          limit 1
        `,
      ]);

      stravaConnected = stravaRows.length > 0;
      weeklyPlannedSessions = plannedRows;

      const brickIds = parents
        .filter((a) => a.discipline === "brick")
        .map((a) => a.id);

      const segmentsByParent = new Map<string, CompletedActivity[]>();
      if (brickIds.length > 0) {
        const segmentsData = await sql<CompletedActivity[]>`
          select *
          from public.completed_activities
          where user_id = ${user.id}
            and parent_brick_id in ${sql(brickIds)}
          order by created_at asc
        `;

        for (const seg of segmentsData) {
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
  } catch (err) {
    console.error("[endurance] PostgreSQL query error:", err);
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
