"use client";

import { Plus } from "lucide-react";
import {
  formatShortDateES,
  getWeekdayFull,
  parseISODate,
} from "@/lib/date-utils";
import { SessionCard } from "@/components/calendar/SessionCard";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { StatusBadge, type DayStatus } from "@/components/ui/StatusBadge";
import { cn } from "@/lib/utils";
import type { PlannedSession, SessionStatus } from "@/types/database";

export interface CalendarDayColumnProps {
  dateISO: string; // YYYY-MM-DD
  todayISO: string; // YYYY-MM-DD (America/Bogota)
  dayStatus: DayStatus;
  sessions: PlannedSession[];
  onCreateSession: (dateISO: string) => void;
  onEditSession: (session: PlannedSession) => void;
  onCompleteSession: (session: PlannedSession) => void;
  onQuickStatus: (id: string, status: SessionStatus) => Promise<void>;
  onDeleteSession: (id: string) => Promise<void>;
}

/**
 * Columna / bloque diario del calendario semanal (adaptada de
 * _handoff/src/components/calendar/CalendarDayColumn.tsx).
 *
 * - Soporta múltiples `PlannedSession[]` por día.
 * - Destaca el día actual (`dateISO === todayISO`) con borde Champagne (`border-primary`).
 * - Muestra el `StatusBadge` del estado diario del motor de racha.
 * - Conserva todas las acciones rápidas de `SessionCard`.
 */
export function CalendarDayColumn({
  dateISO,
  todayISO,
  dayStatus,
  sessions,
  onCreateSession,
  onEditSession,
  onCompleteSession,
  onQuickStatus,
  onDeleteSession,
}: CalendarDayColumnProps) {
  const day = parseISODate(dateISO);
  const isToday = dateISO === todayISO;

  return (
    <section
      className={cn(
        "rounded-xl border transition-colors",
        isToday
          ? "border-primary bg-primary/[0.04]"
          : "border-border bg-card/70"
      )}
    >
      <div className="flex flex-col md:flex-row">
        {/* Cabecera lateral del día */}
        <div className="flex shrink-0 items-center justify-between border-b border-border/80 px-4 py-3.5 md:w-44 md:flex-col md:items-start md:justify-between md:border-b-0 md:border-r">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={cn(
                  "font-display text-sm font-semibold tracking-tight",
                  isToday ? "text-primary" : "text-foreground"
                )}
              >
                {getWeekdayFull(day)}
              </span>
              {isToday && (
                <Badge variant="accent" className="px-1.5 py-0 text-[11px]">
                  Hoy
                </Badge>
              )}
            </div>

            <p className="text-xs font-medium text-muted-foreground tabular-nums">
              {formatShortDateES(dateISO)}
            </p>

            <div className="pt-0.5">
              <StatusBadge kind="day" status={dayStatus} />
            </div>
          </div>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-9 sm:h-8 px-2.5 text-xs text-muted-foreground hover:text-primary md:mt-3"
            onClick={() => onCreateSession(dateISO)}
          >
            <Plus className="size-3.5" />
            <span>Añadir</span>
          </Button>
        </div>

        {/* Lista de sesiones planificadas del día */}
        <div className="flex-1 p-3">
          {sessions.length === 0 ? (
            <div className="flex items-center justify-between gap-2 rounded-lg border border-dashed border-border/80 px-3.5 py-3 text-xs text-muted-foreground">
              <span>Sin sesiones planificadas para este día.</span>
              <button
                type="button"
                onClick={() => onCreateSession(dateISO)}
                className="shrink-0 cursor-pointer rounded-md px-2 py-1 font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                + Planificar
              </button>
            </div>
          ) : (
            <div className="grid gap-3 lg:grid-cols-2">
              {sessions.map((session) => (
                <SessionCard
                  key={session.id}
                  session={session}
                  onEdit={onEditSession}
                  onComplete={onCompleteSession}
                  onQuickStatus={onQuickStatus}
                  onDelete={onDeleteSession}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
