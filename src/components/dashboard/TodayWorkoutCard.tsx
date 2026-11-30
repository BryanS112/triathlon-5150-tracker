"use client";

import Link from "next/link";
import {
  CheckCircle2,
  Clock,
  Loader2,
  XCircle,
  ArrowUpRight,
} from "lucide-react";
import { DISCIPLINE_CONFIG } from "@/lib/constants";
import { formatTimeAMPM } from "@/lib/date-utils";
import { Button, buttonVariants } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { cn } from "@/lib/utils";
import type { Discipline, PlannedSession } from "@/types/database";

export interface TodayWorkoutCardProps {
  session: PlannedSession;
  busy?: boolean;
  onQuickComplete: (session: PlannedSession) => void;
  onSkip: (session: PlannedSession) => void;
}

function detailHrefForDiscipline(discipline: Discipline): {
  href: string;
  label: string;
} {
  if (
    discipline === "gym" ||
    discipline === "rest" ||
    discipline === "study"
  ) {
    return { href: "/calendar", label: "Ver en Calendario" };
  }
  return { href: "/endurance", label: "Abrir Resistencia" };
}

/**
 * Tarjeta de sesión del día inspirada en _handoff/src/components/dashboard/TodayWorkoutCard.tsx,
 * alimentada exclusivamente con campos reales de `PlannedSession`.
 */
export function TodayWorkoutCard({
  session,
  busy = false,
  onQuickComplete,
  onSkip,
}: TodayWorkoutCardProps) {
  const cfg = DISCIPLINE_CONFIG[session.discipline];
  const Icon = cfg.icon;
  const timeLabel = formatTimeAMPM(session.scheduled_time);
  const isCompleted = session.status === "completed";
  const isSkipped = session.status === "skipped";
  const { href: detailHref, label: detailLabel } = detailHrefForDiscipline(
    session.discipline
  );

  const keyDetails: string[] = [];
  if (session.target_duration_min != null) {
    keyDetails.push(`${session.target_duration_min} min`);
  }
  if (session.target_distance_km != null) {
    if (session.discipline === "swim") {
      keyDetails.push(
        `${Math.round(Number(session.target_distance_km) * 1000)} m`
      );
    } else {
      keyDetails.push(`${Number(session.target_distance_km).toFixed(2)} km`);
    }
  }
  if (session.target_rpe != null) {
    keyDetails.push(`RPE objetivo ${session.target_rpe}/10`);
  }

  return (
    <article className="relative flex flex-col justify-between rounded-xl border border-border bg-secondary/35 p-4 transition-colors hover:border-primary/25">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium uppercase tracking-wider",
                cfg.badgeClass
              )}
            >
              <Icon className="size-3" />
              {cfg.shortLabel}
            </span>
            {timeLabel && (
              <span className="inline-flex items-center gap-1 text-xs text-muted-foreground tabular-nums">
                <Clock className="size-3" />
                {timeLabel}
              </span>
            )}
          </div>

          <StatusBadge kind="session" status={session.status} />
        </div>

        <h3 className="mt-2.5 font-display text-lg font-semibold tracking-tight text-foreground">
          {session.title}
        </h3>

        {keyDetails.length > 0 && (
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {keyDetails.map((detail) => (
              <span
                key={detail}
                className="rounded-md border border-border bg-card px-2.5 py-1 text-xs text-muted-foreground tabular-nums"
              >
                {detail}
              </span>
            ))}
          </div>
        )}

        {session.notes && (
          <p className="mt-2.5 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
            {session.notes}
          </p>
        )}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border pt-3">
        {!isCompleted ? (
          <Button
            type="button"
            size="sm"
            className="flex-1"
            disabled={busy}
            onClick={() => onQuickComplete(session)}
          >
            {busy ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <CheckCircle2 className="size-4" />
            )}
            <span>
              {session.discipline === "rest"
                ? "Confirmar descanso"
                : session.discipline === "study"
                  ? "Confirmar estudio"
                  : "Registrar y completar"}
            </span>
          </Button>
        ) : (
          <span className="inline-flex flex-1 items-center gap-1.5 text-xs font-medium text-moss">
            <CheckCircle2 className="size-4" />
            Sesión completada
          </span>
        )}

        <Link
          href={detailHref}
          className={cn(
            buttonVariants({ variant: "outline", size: "sm" }),
            "gap-1"
          )}
        >
          <span>{detailLabel}</span>
          <ArrowUpRight className="size-3.5" />
        </Link>

        {!isCompleted && !isSkipped && (
          <Button
            type="button"
            size="icon"
            variant="ghost"
            className="size-9 text-muted-foreground hover:text-burgundy"
            disabled={busy}
            onClick={() => onSkip(session)}
            aria-label="Marcar sesión como omitida"
            title="Marcar sesión como omitida"
          >
            <XCircle className="size-4" />
          </Button>
        )}
      </div>
    </article>
  );
}
