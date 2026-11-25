import Link from "next/link";
import { CalendarPlus } from "lucide-react";
import { DISCIPLINE_CONFIG } from "@/lib/constants";
import {
  formatTimeAMPM,
  getWeekdayFull,
  parseISODate,
  formatShortDateES,
} from "@/lib/date-utils";
import { Card } from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { PlannedSession } from "@/types/database";

interface UpcomingSessionsProps {
  sessions: PlannedSession[];
  days: string[]; // YYYY-MM-DD de los próximos días
}

export function UpcomingSessions({ sessions, days }: UpcomingSessionsProps) {
  const hasAny = sessions.length > 0;

  return (
    <Card className="p-4 sm:p-5 space-y-3.5">
      <div className="flex items-center justify-between">
        <h2 className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
          Próximas sesiones · 3 días
        </h2>
        <Link
          href="/calendar"
          className="text-xs font-medium text-primary hover:underline"
        >
          Calendario →
        </Link>
      </div>

      {!hasAny ? (
        <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-border px-4 py-6 text-center">
          <p className="text-sm text-muted-foreground">
            No hay sesiones planificadas para los próximos 3 días.
          </p>
          <Link href="/calendar" className={cn(buttonVariants({ size: "sm" }))}>
            <CalendarPlus className="size-4" />
            Planificar sesión
          </Link>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-3">
          {days.map((iso) => {
            const daySessions = sessions.filter((s) => s.scheduled_date === iso);
            const d = parseISODate(iso);
            return (
              <div key={iso} className="space-y-2">
                <p className="font-display text-xs font-semibold text-foreground">
                  {getWeekdayFull(d)}{" "}
                  <span className="font-sans font-normal text-muted-foreground tabular-nums">
                    · {formatShortDateES(iso)}
                  </span>
                </p>
                {daySessions.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-border px-2.5 py-2 text-xs text-muted-foreground">
                    Sin sesiones
                  </p>
                ) : (
                  daySessions.map((s) => {
                    const cfg = DISCIPLINE_CONFIG[s.discipline];
                    const Icon = cfg.icon;
                    const time = formatTimeAMPM(s.scheduled_time);
                    return (
                      <div
                        key={s.id}
                        className={cn(
                          "flex items-center gap-2 rounded-lg border px-2.5 py-2 text-xs",
                          cfg.chipClass
                        )}
                      >
                        <Icon className="size-3.5 shrink-0" />
                        <span className="min-w-0 flex-1 truncate font-medium">
                          {s.title}
                        </span>
                        {time && (
                          <span className="shrink-0 tabular-nums opacity-80">
                            {time}
                          </span>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}
