"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CalendarOff,
  CheckCircle2,
  Clock,
  Loader2,
  XCircle,
  ArrowRight,
  HeartPulse,
} from "lucide-react";
import { DISCIPLINE_CONFIG, SESSION_STATUS_CONFIG } from "@/lib/constants";
import { ANKLE_STATUS_CONFIG } from "@/lib/wellness";
import { formatTimeAMPM, formatShortDateES } from "@/lib/date-utils";
import { updateSessionStatus } from "@/app/(app)/calendar/actions";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type {
  DailyWellness,
  Discipline,
  PlannedSession,
  SessionStatus,
} from "@/types/database";

function registerHref(discipline: Discipline): string | null {
  if (discipline === "gym") return "/gym";
  if (discipline === "rest") return null;
  return "/endurance";
}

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

  const checkedInToday = latestWellness?.log_date === todayISO;
  const ankleCfg = latestWellness
    ? ANKLE_STATUS_CONFIG[latestWellness.ankle_status]
    : null;

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      {/* Sesiones de hoy */}
      <Card className="p-4 lg:col-span-2 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Hoy
          </h2>
          <span className="text-xs text-muted-foreground tabular-nums">
            {formatShortDateES(todayISO)}
          </span>
        </div>

        {error && (
          <p role="alert" className="text-xs text-destructive">
            {error}
          </p>
        )}

        {todaySessions.length === 0 ? (
          <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-border px-4 py-7 text-center">
            <CalendarOff className="size-6 text-muted-foreground" />
            <p className="text-sm font-semibold text-foreground">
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
          <ul className="space-y-2">
            {todaySessions.map((s) => {
              const cfg = DISCIPLINE_CONFIG[s.discipline];
              const Icon = cfg.icon;
              const statusCfg = SESSION_STATUS_CONFIG[s.status];
              const time = formatTimeAMPM(s.scheduled_time);
              const href = registerHref(s.discipline);
              const busy = busyId === s.id;
              const isDone = s.status === "completed";

              return (
                <li
                  key={s.id}
                  className="flex flex-col gap-2.5 rounded-xl border border-border p-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge
                        variant="outline"
                        className={cn("gap-1 text-[11px]", cfg.badgeClass)}
                      >
                        <Icon className="size-3" />
                        {cfg.shortLabel}
                      </Badge>
                      {time && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground tabular-nums">
                          <Clock className="size-3" />
                          {time}
                        </span>
                      )}
                      <Badge
                        variant="outline"
                        className={cn("text-[11px]", statusCfg.badgeClass)}
                      >
                        {statusCfg.label}
                      </Badge>
                    </div>
                    <p className="truncate text-sm font-semibold text-foreground">
                      {s.title}
                    </p>
                    <p className="text-xs text-muted-foreground tabular-nums">
                      {[
                        s.target_duration_min != null && `${s.target_duration_min} min`,
                        s.target_distance_km != null && `${Number(s.target_distance_km)} km`,
                        s.target_rpe != null && `RPE ${s.target_rpe}`,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    {href && !isDone && (
                      <Link
                        href={href}
                        className={cn(buttonVariants({ size: "sm" }), "h-9")}
                      >
                        Registrar
                      </Link>
                    )}
                    <Button
                      type="button"
                      size="icon"
                      variant="outline"
                      className="size-9"
                      disabled={busy || isDone}
                      onClick={() => handleStatus(s.id, "completed")}
                      aria-label="Marcar como completada"
                      title="Marcar como completada"
                    >
                      {busy ? (
                        <Loader2 className="size-4 animate-spin" />
                      ) : (
                        <CheckCircle2 className="size-4 text-emerald-500" />
                      )}
                    </Button>
                    <Button
                      type="button"
                      size="icon"
                      variant="outline"
                      className="size-9"
                      disabled={busy || s.status === "skipped"}
                      onClick={() => handleStatus(s.id, "skipped")}
                      aria-label="Marcar como omitida"
                      title="Marcar como omitida"
                    >
                      <XCircle className="size-4 text-muted-foreground" />
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      {/* Semáforo de tobillos */}
      <Card className="p-4 space-y-3">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Semáforo de tobillos
        </h2>
        {latestWellness && ankleCfg ? (
          <div className="space-y-2">
            <div className="flex items-center gap-3">
              <span className={cn("size-8 rounded-full", ankleCfg.dotClass)} />
              <div>
                <p className="text-xl font-bold leading-none text-foreground">
                  {ankleCfg.label}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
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
        {!checkedInToday && (
          <Link
            href="/wellness"
            className={cn(buttonVariants({ size: "sm" }), "w-full")}
          >
            <HeartPulse className="size-4" />
            Hacer check-in de hoy
          </Link>
        )}
        {checkedInToday && (
          <Link
            href="/wellness"
            className="text-xs font-medium text-primary hover:underline"
          >
            Ver o editar el check-in de hoy →
          </Link>
        )}
      </Card>
    </div>
  );
}
