import { Flame, Moon } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Indicador de racha adaptado de _handoff/src/components/ui/StreakBadge.tsx.
 * Sin valores por defecto inventados: todos los números llegan calculados
 * desde registros reales de Supabase (ver motor de racha).
 */
export interface StreakBadgeProps {
  currentStreak: number;
  bestStreak: number;
  /** null cuando aún no hay días programados en la semana. */
  weeklyPercentage: number | null;
  completedDaysThisWeek: number;
  scheduledDaysThisWeek: number;
  variant?: "banner" | "compact" | "pill";
  showRuleNote?: boolean;
  className?: string;
}

const RULE_NOTE = "Descanso programado: preserva tu racha sin penalización";

function dayLabel(n: number) {
  return n === 1 ? "día" : "días";
}

export function StreakBadge({
  currentStreak,
  bestStreak,
  weeklyPercentage,
  completedDaysThisWeek,
  scheduledDaysThisWeek,
  variant = "banner",
  showRuleNote = false,
  className,
}: StreakBadgeProps) {
  const active = currentStreak > 0;
  const flameClass = active ? "text-champagne" : "text-muted-foreground";

  if (variant === "pill") {
    return (
      <span
        className={cn(
          "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium tabular-nums",
          active
            ? "border-champagne/25 bg-champagne/12 text-champagne"
            : "border-border bg-muted text-muted-foreground",
          className
        )}
        title={showRuleNote ? RULE_NOTE : undefined}
      >
        <Flame className="size-3.5" />
        {currentStreak} {dayLabel(currentStreak)}
      </span>
    );
  }

  if (variant === "compact") {
    return (
      <div
        className={cn(
          "flex items-center gap-3 rounded-xl border border-border bg-card px-3 py-2",
          className
        )}
      >
        <Flame className={cn("size-5 shrink-0", flameClass)} />
        <div className="min-w-0">
          <div className="font-display text-lg font-semibold leading-none tabular-nums">
            {currentStreak}{" "}
            <span className="text-xs font-normal text-muted-foreground">
              {dayLabel(currentStreak)} de racha
            </span>
          </div>
          <div className="mt-1 text-[11px] text-muted-foreground tabular-nums">
            Mejor: {bestStreak} · Semana: {completedDaysThisWeek}/
            {scheduledDaysThisWeek}
          </div>
        </div>
      </div>
    );
  }

  const pct = weeklyPercentage === null ? null : Math.round(weeklyPercentage);

  return (
    <section
      aria-label="Racha de entrenamiento"
      className={cn(
        "rounded-xl border border-border bg-card p-4 sm:p-5",
        className
      )}
    >
      <div className="flex flex-wrap items-center gap-x-6 gap-y-4">
        <div className="flex items-center gap-3">
          <div
            className={cn(
              "flex size-11 items-center justify-center rounded-lg border",
              active
                ? "border-champagne/25 bg-champagne/12"
                : "border-border bg-muted"
            )}
          >
            <Flame className={cn("size-5", flameClass)} />
          </div>
          <div>
            <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-muted-foreground">
              Racha actual
            </p>
            <p className="font-display text-2xl font-semibold leading-tight tabular-nums">
              {currentStreak}{" "}
              <span className="text-sm font-normal text-muted-foreground">
                {dayLabel(currentStreak)}
              </span>
            </p>
          </div>
        </div>

        <div className="h-10 w-px bg-border max-sm:hidden" />

        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-muted-foreground">
            Mejor racha
          </p>
          <p className="font-display text-xl font-semibold tabular-nums">
            {bestStreak}
          </p>
        </div>

        <div className="min-w-[160px] flex-1">
          <div className="flex items-baseline justify-between">
            <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-muted-foreground">
              Cumplimiento semanal
            </p>
            <p className="text-sm font-medium tabular-nums">
              {pct === null ? "—" : `${pct}%`}
            </p>
          </div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-champagne transition-[width]"
              style={{ width: `${pct ?? 0}%` }}
            />
          </div>
          <p className="mt-1.5 text-[11px] text-muted-foreground tabular-nums">
            {scheduledDaysThisWeek === 0
              ? "Sin días programados esta semana"
              : `${completedDaysThisWeek} de ${scheduledDaysThisWeek} días completados`}
          </p>
        </div>
      </div>

      {showRuleNote && (
        <p className="mt-4 flex items-center gap-1.5 border-t border-border pt-3 text-[11px] text-muted-foreground">
          <Moon className="size-3.5 text-slate-tone" />
          {RULE_NOTE}
        </p>
      )}
    </section>
  );
}
