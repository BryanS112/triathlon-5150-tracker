"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarOff, ArrowRight, HeartPulse } from "lucide-react";
import { ANKLE_STATUS_CONFIG } from "@/lib/wellness";
import { formatShortDateES } from "@/lib/date-utils";
import { updateSessionStatus } from "@/app/(app)/calendar/actions";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { TodayWorkoutCard } from "@/components/dashboard/TodayWorkoutCard";
import { CompleteWorkoutModal } from "@/components/workout/CompleteWorkoutModal";
import { cn } from "@/lib/utils";
import type {
  DailyWellness,
  PlannedSession,
  SessionStatus,
} from "@/types/database";

interface TodayBlockProps {
  todaySessions: PlannedSession[];
  latestWellness: DailyWellness | null;
  todayISO: string;
}

export function TodayBlock({
  todaySessions,
  latestWellness,
  todayISO,
}: TodayBlockProps) {
  const router = useRouter();
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [modalSession, setModalSession] =
    React.useState<PlannedSession | null>(null);

  const handleStatus = async (id: string, status: SessionStatus) => {
    setBusyId(id);
    setError(null);
    try {
      const res = await updateSessionStatus(id, status);
      if (!res.ok) setError(res.error);
      else router.refresh();
    } finally {
      setBusyId(null);
    }
  };

  const handleQuickComplete = (session: PlannedSession) => {
    if (session.discipline === "rest") {
      void handleStatus(session.id, "completed");
      return;
    }
    setModalSession(session);
  };

  const checkedInToday = latestWellness?.log_date === todayISO;
  const ankleCfg = latestWellness
    ? ANKLE_STATUS_CONFIG[latestWellness.ankle_status]
    : null;

  return (
    <>
      <div className="grid gap-4 lg:grid-cols-3">
        {/* Sesiones de hoy */}
        <Card className="p-4 sm:p-5 lg:col-span-2 space-y-3.5">
          <div className="flex items-center justify-between">
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
              Sesiones de hoy
            </h2>
            <span className="text-xs text-muted-foreground tabular-nums">
              {formatShortDateES(todayISO)}
            </span>
          </div>

          {error && (
            <p role="alert" className="text-xs text-burgundy">
              {error}
            </p>
          )}

          {todaySessions.length === 0 ? (
            <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-border px-4 py-8 text-center">
              <CalendarOff className="size-6 text-muted-foreground" />
              <p className="font-display text-sm font-semibold text-foreground">
                Día de descanso / sin sesiones programadas
              </p>
              <p className="text-xs text-muted-foreground">
                Planifica tu próxima sesión o registra una actividad libre.
              </p>
              <Link
                href="/calendar"
                className={cn(buttonVariants({ size: "sm" }), "mt-1")}
              >
                Ir al calendario
                <ArrowRight className="size-3.5" />
              </Link>
            </div>
          ) : (
            <div className="space-y-3">
              {todaySessions.map((s) => (
                <TodayWorkoutCard
                  key={s.id}
                  session={s}
                  busy={busyId === s.id}
                  onQuickComplete={handleQuickComplete}
                  onSkip={(session) =>
                    void handleStatus(session.id, "skipped")
                  }
                />
              ))}
            </div>
          )}
        </Card>

        {/* Semáforo de tobillos */}
        <Card className="p-4 sm:p-5 flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
              Semáforo de tobillos
            </h2>
            {latestWellness && ankleCfg ? (
              <div className="space-y-2.5">
                <div className="flex items-center gap-3">
                  <span
                    className={cn(
                      "size-8 shrink-0 rounded-full ring-4 ring-border/40",
                      ankleCfg.dotClass
                    )}
                  />
                  <div>
                    <p className="font-display text-xl font-semibold leading-none text-foreground">
                      {ankleCfg.label}
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                      {ankleCfg.description}
                    </p>
                  </div>
                </div>
                <p className="text-[11px] text-muted-foreground tabular-nums">
                  Último registro: {formatShortDateES(latestWellness.log_date)}
                  {!checkedInToday && " (no es de hoy)"}
                </p>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                Aún no hay registros de bienestar.
              </p>
            )}
          </div>

          <div>
            {!checkedInToday ? (
              <Link
                href="/wellness"
                className={cn(buttonVariants({ size: "sm" }), "w-full")}
              >
                <HeartPulse className="size-4" />
                Hacer check-in de hoy
              </Link>
            ) : (
              <Link
                href="/wellness"
                className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
              >
                Ver o editar el check-in de hoy →
              </Link>
            )}
          </div>
        </Card>
      </div>

      {/* Modal montado condicionalmente con key={modalSession.id} */}
      {modalSession && (
        <CompleteWorkoutModal
          key={modalSession.id}
          session={modalSession}
          onClose={() => setModalSession(null)}
        />
      )}
    </>
  );
}
