import Link from "next/link";
import { Flag, Flame } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import type { TrainingPhase } from "@/types/database";

export interface RaceHeroProps {
  raceName: string;
  raceDateLabel: string;
  daysLeft: number;
  progressPct: number;
  activePhase: TrainingPhase | null;
  phasesCount: number;
}

export function RaceHero({
  raceName,
  raceDateLabel,
  daysLeft,
  progressPct,
  activePhase,
  phasesCount,
}: RaceHeroProps) {
  const safeDays = Math.max(0, daysLeft);
  const weeks = Math.floor(safeDays / 7);
  const remDays = safeDays % 7;

  return (
    <Card className="p-4 sm:p-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <div className="flex size-12 shrink-0 items-center justify-center rounded-xl border border-champagne/25 bg-champagne/12 text-champagne">
            <Flame className="size-6" />
          </div>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
              {raceName} · <span className="tabular-nums">{raceDateLabel}</span>
            </p>
            <p className="mt-1 flex items-baseline gap-2">
              <span className="font-display text-4xl font-semibold leading-none tracking-tight tabular-nums text-foreground">
                {safeDays}
              </span>
              <span className="text-sm font-medium text-muted-foreground">
                {safeDays === 1 ? "día" : "días"}
              </span>
              <span className="text-xs text-muted-foreground tabular-nums">
                ({weeks} sem {remDays} d)
              </span>
            </p>
          </div>
        </div>

        <div className="sm:w-72 space-y-2.5">
          {activePhase ? (
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="accent" className="gap-1 text-[11px]">
                <Flag className="size-3" />
                Etapa {activePhase.phase_order}/{phasesCount}
              </Badge>
              <span className="font-display text-sm font-semibold text-foreground">
                {activePhase.name}
              </span>
            </div>
          ) : (
            <Link
              href="/calendar"
              className="text-xs font-medium text-primary hover:underline"
            >
              Cargar las etapas del 5150 en el Calendario →
            </Link>
          )}
          <div>
            <div className="flex items-center justify-between text-[11px] text-muted-foreground">
              <span className="font-semibold uppercase tracking-[0.16em]">
                Progreso de preparación
              </span>
              <span className="font-semibold tabular-nums text-foreground">
                {progressPct}%
              </span>
            </div>
            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-champagne transition-all"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        </div>
      </div>
    </Card>
  );
}
