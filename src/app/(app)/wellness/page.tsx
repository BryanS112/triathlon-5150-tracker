import * as React from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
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

  if (
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  ) {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (user) {
      const { data } = await supabase
        .from("daily_wellness")
        .select("*")
        .eq("user_id", user.id)
        .gte("log_date", fromISO)
        .lte("log_date", todayISO)
        .order("log_date", { ascending: false });
      logs = (data as DailyWellness[] | null) ?? [];
    }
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
