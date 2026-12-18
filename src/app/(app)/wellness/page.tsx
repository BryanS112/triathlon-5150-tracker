import * as React from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { sql } from "@/lib/db";
import { getAuthenticatedUser } from "@/lib/session";
import { shouldUseSupabaseRest, supabaseRestSelect } from "@/lib/supabase";
import { addDays, parseISODate, toISODate } from "@/lib/date-utils";
import { getTodayISO } from "@/lib/today";
import { WellnessView } from "@/components/wellness/WellnessView";
import type { DailyWellness } from "@/types/database";

export const metadata: Metadata = {
  title: "Bienestar",
};

function WellnessSkeleton() {
  return (
    <div className="space-y-5 animate-pulse">
      <div className="flex items-center gap-3 border-b border-border pb-4">
        <div className="size-10 rounded-xl bg-muted" />
        <div className="space-y-1.5">
          <div className="h-5 w-32 rounded bg-muted" />
          <div className="h-3.5 w-64 rounded bg-muted" />
        </div>
      </div>
      <div className="h-32 rounded-xl bg-muted/60" />
      <div className="h-80 rounded-xl bg-muted/50" />
      <div className="h-40 rounded-xl bg-muted/40" />
    </div>
  );
}

async function WellnessContent() {
  await connection();

  const todayISO = getTodayISO();
  const fromISO = toISODate(addDays(parseISODate(todayISO), -13));

  let logs: DailyWellness[] = [];

  try {
    const user = await getAuthenticatedUser();
    if (user) {
      if (shouldUseSupabaseRest()) {
        const res = await supabaseRestSelect<DailyWellness>(
          "daily_wellness",
          `select=*&user_id=eq.${user.id}&log_date=gte.${fromISO}&log_date=lte.${todayISO}&order=log_date.desc`,
          { useServiceRole: true }
        );
        logs = res.ok ? res.data : [];
      } else {
        logs = await sql<DailyWellness[]>`
          select *
          from public.daily_wellness
          where user_id = ${user.id}
            and log_date >= ${fromISO}
            and log_date <= ${todayISO}
          order by log_date desc
        `;
      }
    }
  } catch (err) {
    console.error("[wellness] PostgreSQL query error:", err);
  }

  return <WellnessView initialLogs={logs} initialTodayISO={todayISO} />;
}

export default function WellnessPage() {
  return (
    <React.Suspense fallback={<WellnessSkeleton />}>
      <WellnessContent />
    </React.Suspense>
  );
}
