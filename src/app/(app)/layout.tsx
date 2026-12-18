import * as React from "react";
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
import { computeRecoverySummary, formatLongDateES } from "@/lib/recovery";
import { Sidebar } from "@/components/layout/Sidebar";
import { Header } from "@/components/layout/Header";
import { BottomNav } from "@/components/layout/BottomNav";
import type { DailyWellness, PlannedSession, Profile } from "@/types/database";

const FALLBACK_RACE_DATE = "2027-09-05";

async function ShellChrome() {
  await connection();

  const todayISO = getTodayISO();
  const today = parseISODate(todayISO);
  const weekStart = getStartOfWeek(today);
  const weekStartISO = toISODate(weekStart);
  const weekEndISO = toISODate(addDays(weekStart, 6));

  let profile: Pick<
    Profile,
    "full_name" | "target_race_name" | "target_race_date"
  > | null = null;
  let latestWellness: DailyWellness | null = null;
  let weekPlanned: Pick<PlannedSession, "discipline" | "status">[] = [];

  try {
    const user = await getAuthenticatedUser();
    if (user) {
      if (shouldUseSupabaseRest()) {
        const serverOpts = { useServiceRole: true } as const;
        const [pRes, wRes, sRes] = await Promise.all([
          supabaseRestSelect<
            Pick<Profile, "full_name" | "target_race_name" | "target_race_date">
          >(
            "profiles",
            `select=full_name,target_race_name,target_race_date&id=eq.${user.id}&limit=1`,
            serverOpts
          ),
          supabaseRestSelect<DailyWellness>(
            "daily_wellness",
            `select=*&user_id=eq.${user.id}&order=log_date.desc&limit=1`,
            serverOpts
          ),
          supabaseRestSelect<Pick<PlannedSession, "discipline" | "status">>(
            "planned_sessions",
            `select=discipline,status&user_id=eq.${user.id}&scheduled_date=gte.${weekStartISO}&scheduled_date=lte.${weekEndISO}`,
            serverOpts
          ),
        ]);
        profile = pRes.ok ? pRes.data[0] ?? null : null;
        latestWellness = wRes.ok ? wRes.data[0] ?? null : null;
        weekPlanned = sRes.ok ? sRes.data : [];
      } else {
        const [profileRows, wellnessRows, plannedRows] = await Promise.all([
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
          sql<DailyWellness[]>`
            select *
            from public.daily_wellness
            where user_id = ${user.id}
            order by log_date desc
            limit 1
          `,
          sql<Pick<PlannedSession, "discipline" | "status">[]>`
            select discipline, status
            from public.planned_sessions
            where user_id = ${user.id}
              and scheduled_date >= ${weekStartISO}
              and scheduled_date <= ${weekEndISO}
          `,
        ]);

        profile = profileRows[0] ?? null;
        latestWellness = wellnessRows[0] ?? null;
        weekPlanned = plannedRows;
      }
    }
  } catch (err) {
    console.error("[layout] Shell telemetry query error:", err);
  }

  const athleteName = profile?.full_name?.trim() || "Brayan Sandoval";
  const raceName = (profile?.target_race_name?.trim() || "CARTAGENA 5150").toUpperCase();
  const raceDateISO = profile?.target_race_date || FALLBACK_RACE_DATE;
  const daysLeft = Math.max(
    0,
    Math.round(
      (parseISODate(raceDateISO).getTime() - today.getTime()) / 86_400_000
    )
  );
  const raceBadge = `${raceName} · T-${daysLeft}D`;

  const recovery = computeRecoverySummary(latestWellness);

  const activePlanned = weekPlanned.filter(
    (s) =>
      s.discipline !== "rest" &&
      s.discipline !== "study" &&
      s.status !== "rescheduled"
  );
  const completedCount = activePlanned.filter(
    (s) => s.status === "completed"
  ).length;
  const weeklyLoadPct =
    activePlanned.length > 0
      ? Math.round((completedCount / activePlanned.length) * 100)
      : 0;

  const todayLongLabel = formatLongDateES(todayISO);

  return (
    <>
      <Sidebar
        athleteName={athleteName}
        athleteSubtitle="Triatlón 5150 · Amateur Elite"
        raceBadge={raceBadge}
      />
      <Header
        athleteName={athleteName}
        todayLongLabel={todayLongLabel}
        recoveryScore={recovery.score}
        recoveryLabel={recovery.label}
        recoveryOptimal={recovery.isOptimal}
        weeklyLoadPct={weeklyLoadPct}
      />
    </>
  );
}

function ShellChromeFallback() {
  return (
    <>
      <Sidebar />
      <Header />
    </>
  );
}

export default function AppShellLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-primary-foreground focus:outline-none focus:ring-2 focus:ring-ring"
      >
        Saltar al contenido principal
      </a>

      <React.Suspense fallback={<ShellChromeFallback />}>
        <ShellChrome />
      </React.Suspense>

      {/* Contenedor principal con margen lateral en escritorio y espacio inferior en móvil */}
      <main
        id="main-content"
        tabIndex={-1}
        className="flex-1 md:pl-64 pb-[calc(5.25rem+env(safe-area-inset-bottom))] md:pb-12 outline-none"
      >
        <div className="mx-auto max-w-[1360px] px-4 py-5 sm:px-6 sm:py-6 lg:px-10 lg:py-8">
          {children}
        </div>
      </main>

      {/* Barra de navegación inferior fija en móvil */}
      <BottomNav />
    </div>
  );
}
