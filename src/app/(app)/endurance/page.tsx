import * as React from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { sql } from "@/lib/db";
import { getAuthenticatedUser } from "@/lib/session";
import {
  addDays,
  getStartOfWeek,
  parseISODate,
  toISODate,
} from "@/lib/date-utils";
import { getTodayISO } from "@/lib/today";
import { buildDashboardMetrics } from "@/lib/dashboard-metrics";
import { EnduranceView } from "@/components/endurance/EnduranceView";
import { isStravaConfigured } from "@/lib/strava";
import type { EnduranceActivityWithSegments } from "@/app/(app)/endurance/actions";
import type {
  CompletedActivity,
  PlannedSession,
  TrainingPhase,
  TrainingZone,
} from "@/types/database";

export const metadata: Metadata = {
  title: "Rendimiento & Disciplinas",
};

function EnduranceSkeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="h-24 rounded-2xl bg-[#13161d]" />
      <div className="h-72 rounded-2xl bg-[#13161d]" />
      <div className="h-72 rounded-2xl bg-[#13161d]" />
      <div className="h-64 rounded-2xl bg-[#13161d]" />
    </div>
  );
}

function formatHoursLabel(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  return `${h}h ${String(m).padStart(2, "0")}m`;
}

async function EnduranceContent() {
  await connection();

  const todayISO = getTodayISO();
  const today = parseISODate(todayISO);
  const weekStart = getStartOfWeek(today);
  const weekStartISO = toISODate(weekStart);
  const weekEndISO = toISODate(addDays(weekStart, 6));
  const historyFromISO = toISODate(addDays(today, -27));
  const plannedStartISO = toISODate(addDays(today, -3));
  const plannedEndISO = toISODate(addDays(today, 7));

  let history: EnduranceActivityWithSegments[] = [];
  let recentAllActivities: CompletedActivity[] = [];
  let weeklyPlannedSessions: PlannedSession[] = [];
  let phases: TrainingPhase[] = [];
  let trainingZones: TrainingZone[] = [];
  let stravaConnected = false;
  const stravaConfigured = isStravaConfigured();

  try {
    const user = await getAuthenticatedUser();
    if (user) {
      const [parents, recentRows, plannedRows, phaseRows, zoneRows, stravaRows] =
        await Promise.all([
          sql<CompletedActivity[]>`
            select *
            from public.completed_activities
            where user_id = ${user.id}
              and discipline in ('run', 'bike', 'swim', 'brick')
              and parent_brick_id is null
            order by activity_date desc, created_at desc
            limit 20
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
              and discipline in ('run', 'bike', 'swim', 'brick')
              and status != 'completed'
              and scheduled_date >= ${plannedStartISO}
              and scheduled_date <= ${plannedEndISO}
            order by scheduled_date asc
          `,
          sql<TrainingPhase[]>`
            select *
            from public.training_phases
            where user_id = ${user.id}
            order by phase_order asc
          `,
          sql<TrainingZone[]>`
            select *
            from public.training_zones
            where user_id = ${user.id}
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
      recentAllActivities = recentRows;
      phases = phaseRows;
      trainingZones = zoneRows;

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

  const activePhase =
    phases.find((p) => p.start_date <= todayISO && p.end_date >= todayISO) ??
    null;

  // Cálculo TSB (Fitness crónico - Fatiga aguda normalizada) solo sobre actividades reales
  const metrics = buildDashboardMetrics(recentAllActivities, [], todayISO);
  const lastTrend = metrics.loadTrend[metrics.loadTrend.length - 1];
  const tsbValue =
    metrics.hasAnyActivity && lastTrend
      ? Math.round((lastTrend.chronic - lastTrend.acute) * 0.25)
      : null;

  // Serie resumida de 7 puntos para el gráfico de TSB
  const tsbSeries = metrics.hasAnyActivity
    ? metrics.loadTrend
        .filter(
          (_, idx) => idx % 4 === 0 || idx === metrics.loadTrend.length - 1
        )
        .map((pt) => ({
          label: pt.label,
          tsb: Math.round((pt.chronic - pt.acute) * 0.25),
        }))
    : [];

  // Volumen semanal por disciplina (o últimos 7 días si la semana actual está en 0)
  const weekActs = recentAllActivities.filter(
    (a) =>
      a.activity_date >= weekStartISO &&
      a.activity_date <= weekEndISO &&
      a.discipline !== "brick"
  );
  const sourceActs =
    weekActs.length > 0
      ? weekActs
      : recentAllActivities.filter((a) => a.discipline !== "brick");

  let bikeMin = 0;
  let runMin = 0;
  let swimGymMin = 0;
  let weekRunKm = 0;

  for (const a of sourceActs) {
    if (a.discipline === "bike") bikeMin += a.duration_min;
    else if (a.discipline === "run") runMin += a.duration_min;
    else if (a.discipline === "swim" || a.discipline === "gym")
      swimGymMin += a.duration_min;
  }

  for (const a of weekActs) {
    if (a.discipline === "run") weekRunKm += Number(a.distance_km ?? 0);
  }

  const totalMin = bikeMin + runMin + swimGymMin;
  const volumeDistribution =
    totalMin > 0
      ? {
          totalHoursLabel: formatHoursLabel(totalMin),
          bikePct: Math.round((bikeMin / totalMin) * 100),
          bikeHoursLabel: formatHoursLabel(bikeMin),
          runPct: Math.round((runMin / totalMin) * 100),
          runHoursLabel: formatHoursLabel(runMin),
          swimPct: Math.max(
            0,
            100 -
              Math.round((bikeMin / totalMin) * 100) -
              Math.round((runMin / totalMin) * 100)
          ),
          swimHoursLabel: formatHoursLabel(swimGymMin),
        }
      : {
          totalHoursLabel: "0h 00m",
          bikePct: 0,
          bikeHoursLabel: "0h 00m",
          runPct: 0,
          runHoursLabel: "0h 00m",
          swimPct: 0,
          swimHoursLabel: "0h 00m",
        };

  return (
    <EnduranceView
      initialHistory={history}
      weeklyPlannedSessions={weeklyPlannedSessions}
      initialTodayISO={todayISO}
      stravaConfigured={stravaConfigured}
      stravaConnected={stravaConnected}
      activePhase={activePhase}
      trainingZones={trainingZones}
      tsbValue={tsbValue}
      tsbSeries={tsbSeries}
      weekRunKm={weekRunKm}
      volumeDistribution={volumeDistribution}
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
