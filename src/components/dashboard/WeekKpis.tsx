import Link from "next/link";
import {
  CheckCircle2,
  Clock,
  Footprints,
  Bike,
  Waves,
  Dumbbell,
  Flame,
  Gauge,
  Activity,
  type LucideIcon,
} from "lucide-react";
import {
  formatMinutes,
  type DisciplinePlannedVsActual,
  type WeekKpis as WeekKpisData,
} from "@/lib/dashboard-metrics";
import { cn } from "@/lib/utils";

function formatPct(pct: number | null): string {
  return pct !== null ? `${pct}%` : "—";
}

function clampBar(pct: number | null): number {
  if (pct === null || Number.isNaN(pct)) return 0;
  return Math.max(0, Math.min(100, pct));
}

function pctToneClass(pct: number | null): string {
  if (pct === null) return "text-muted-foreground border-border bg-white/[0.03]";
  if (pct >= 80) return "text-moss border-moss/30 bg-moss/10";
  if (pct >= 50) return "text-champagne border-champagne/30 bg-champagne/12";
  return "text-umber border-umber/30 bg-umber/12";
}

function barColorClass(pct: number | null): string {
  if (pct === null || pct === 0) return "bg-foreground/15";
  if (pct >= 80) return "bg-moss";
  if (pct >= 50) return "bg-champagne";
  return "bg-umber";
}

interface DisciplineRowCardProps {
  row: DisciplinePlannedVsActual;
  icon: LucideIcon;
  accentColor: string;
  barColor: string;
  extraFooter?: React.ReactNode;
}

function DisciplineComparisonCard({
  row,
  icon: Icon,
  accentColor,
  barColor,
  extraFooter,
}: DisciplineRowCardProps) {
  const hasDistance = row.unit === "km" || row.unit === "m";
  const actualDistLabel =
    row.unit === "m"
      ? `${row.actualDistance.toLocaleString("es-CO")} m`
      : `${row.actualDistance.toFixed(2)} km`;
  const plannedDistLabel =
    row.plannedDistance > 0
      ? row.unit === "m"
        ? `${row.plannedDistance.toLocaleString("es-CO")} m`
        : `${row.plannedDistance} km`
      : `0 ${row.unit}`;

  const actualTimeLabel = formatMinutes(
    row.actualMinutes,
    row.actualSecondsRemainder
  );
  const plannedTimeLabel =
    row.plannedMinutes > 0 ? formatMinutes(row.plannedMinutes) : "0h 00m";

  return (
    <div className="rounded-xl bg-muted/60 p-4 flex flex-col justify-between space-y-3.5">
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span
              className={cn(
                "flex size-7 items-center justify-center rounded-lg border border-border bg-card",
                accentColor
              )}
            >
              <Icon className="size-3.5" />
            </span>
            <div>
              <h3 className="font-display text-sm font-semibold text-foreground">
                {row.label}
              </h3>
              <p className="font-mono text-[11px] text-muted-foreground tabular-nums">
                {row.completedPlanSessions}/{row.plannedSessions} plan. ·{" "}
                {row.actualActivitiesCount}{" "}
                {row.actualActivitiesCount === 1 ? "reg." : "regs."}
              </p>
            </div>
          </div>

          <span
            className={cn(
              "inline-flex items-center rounded-md border px-2 py-0.5 font-mono text-xs font-semibold tabular-nums",
              pctToneClass(row.compliancePct)
            )}
            title="Porcentaje de cumplimiento de la disciplina"
          >
            {formatPct(row.compliancePct)}
          </span>
        </div>

        {/* Barra de progreso Planificado vs. Real */}
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-foreground/5">
          <div
            className={cn("h-full rounded-full transition-all duration-500", barColor)}
            style={{ width: `${clampBar(row.compliancePct)}%` }}
          />
        </div>

        {/* Métricas comparadas (Real vs Planificado) */}
        <div className="grid grid-cols-2 gap-2 pt-0.5 text-xs">
          <div className="rounded-lg border border-border bg-card/70 px-2.5 py-2">
            <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
              TIEMPO (REAL / PLAN)
            </p>
            <p className="mt-1 font-mono text-xs font-semibold text-foreground tabular-nums">
              {actualTimeLabel}{" "}
              <span className="font-normal text-muted-foreground">
                / {plannedTimeLabel}
              </span>
            </p>
          </div>

          {hasDistance ? (
            <div className="rounded-lg border border-border bg-card/70 px-2.5 py-2">
              <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
                DISTANCIA (REAL / PLAN)
              </p>
              <p className="mt-1 font-mono text-xs font-semibold text-foreground tabular-nums">
                {actualDistLabel}{" "}
                <span className="font-normal text-muted-foreground">
                  / {plannedDistLabel}
                </span>
              </p>
            </div>
          ) : (
            <div className="rounded-lg border border-border bg-card/70 px-2.5 py-2">
              <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
                CARGA sRPE (REAL / PLAN)
              </p>
              <p className="mt-1 font-mono text-xs font-semibold text-foreground tabular-nums">
                {row.actualLoadSrpe} UA{" "}
                <span className="font-normal text-muted-foreground">
                  / {row.plannedLoadSrpe} UA
                </span>
              </p>
            </div>
          )}
        </div>
      </div>

      {extraFooter && (
        <div className="pt-2 border-t border-border text-[11px] text-muted-foreground">
          {extraFooter}
        </div>
      )}
    </div>
  );
}

export function WeekKpis({ kpis }: { kpis: WeekKpisData }) {
  const pva = kpis.plannedVsActual;
  const evo = pva.evolutionPro;
  const brickRow = pva.byDiscipline.brick;
  const hasBricks =
    brickRow.plannedSessions > 0 || brickRow.actualActivitiesCount > 0;

  return (
    <section className="rounded-2xl border border-border bg-card p-5 sm:p-7 space-y-6">
      {/* Cabecera editorial */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between border-b border-border pb-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-champagne">
            <span className="size-1.5 rounded-full bg-champagne" />
            <span>CONTROL DE CARGA · PLANIFICADO VS. REAL (LUN–DOM)</span>
          </div>
          <h2 className="font-display text-xl sm:text-2xl font-semibold tracking-tight text-foreground">
            Cumplimiento Semanal &amp; Volumen Ejecutado
          </h2>
          <p className="text-xs text-muted-foreground">
            Comparativa en tiempo real entre tu plan del microciclo y las sesiones registradas rumbo al 5150 Cartagena.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          <Link
            href="/calendar"
            className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground hover:text-foreground transition-colors"
          >
            Calendario →
          </Link>
          <span className="text-foreground/20">|</span>
          <Link
            href="/report"
            className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-champagne hover:underline"
          >
            Reporte Coach IA →
          </Link>
        </div>
      </div>

      {/* 4 Tarjetas Maestras: Sesiones, Tiempo, Distancia/Carga y Ratio A:C */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {/* 1. Sesiones y % de Cumplimiento */}
        <div className="rounded-xl bg-muted/60 p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
              <CheckCircle2 className="size-3.5 text-moss" />
              CUMPLIMIENTO PLAN
            </span>
            <span
              className={cn(
                "rounded-md border px-2 py-0.5 font-mono text-xs font-semibold tabular-nums",
                pctToneClass(pva.sessionCompliancePct)
              )}
            >
              {formatPct(pva.sessionCompliancePct)}
            </span>
          </div>

          <div className="flex items-baseline justify-between gap-2">
            <p className="font-display text-2xl font-semibold text-foreground tabular-nums">
              {pva.completedPlanSessionsCount}{" "}
              <span className="text-sm font-normal text-muted-foreground">
                / {pva.plannedSessionsCount} ses.
              </span>
            </p>
            <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
              {pva.actualActivitiesCount} reg.
            </span>
          </div>

          <div className="h-1.5 w-full overflow-hidden rounded-full bg-foreground/5">
            <div
              className={cn(
                "h-full rounded-full transition-all duration-500",
                barColorClass(pva.sessionCompliancePct)
              )}
              style={{ width: `${clampBar(pva.sessionCompliancePct)}%` }}
            />
          </div>

          <p className="text-[11px] text-muted-foreground tabular-nums">
            {pva.plannedSessionsCount > 0
              ? `${pva.completedPlanSessionsCount} completadas · ${pva.pendingPlanSessionsCount} pendientes${
                  pva.partialPlanSessionsCount > 0
                    ? ` · ${pva.partialPlanSessionsCount} parcial`
                    : ""
                }${
                  pva.skippedPlanSessionsCount > 0
                    ? ` · ${pva.skippedPlanSessionsCount} omit.`
                    : ""
                }`
              : "Sin sesiones activas planificadas esta semana"}
          </p>
        </div>

        {/* 2. Tiempo Real vs Planificado */}
        <div className="rounded-xl bg-muted/60 p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
              <Clock className="size-3.5 text-champagne" />
              TIEMPO REAL VS PLAN
            </span>
            <span
              className={cn(
                "rounded-md border px-2 py-0.5 font-mono text-xs font-semibold tabular-nums",
                pctToneClass(pva.durationCompliancePct)
              )}
            >
              {formatPct(pva.durationCompliancePct)}
            </span>
          </div>

          <p className="font-display text-2xl font-semibold text-foreground tabular-nums">
            {formatMinutes(pva.actualMinutes, pva.actualSecondsRemainder)}{" "}
            <span className="text-sm font-normal text-muted-foreground">
              / {formatMinutes(pva.plannedMinutes)}
            </span>
          </p>

          <div className="h-1.5 w-full overflow-hidden rounded-full bg-foreground/5">
            <div
              className={cn(
                "h-full rounded-full transition-all duration-500",
                barColorClass(pva.durationCompliancePct)
              )}
              style={{ width: `${clampBar(pva.durationCompliancePct)}%` }}
            />
          </div>

          <p className="text-[11px] text-muted-foreground tabular-nums">
            {pva.plannedMinutes > 0
              ? `${pva.actualMinutes} min ejecutados de ${pva.plannedMinutes} min objetivo`
              : `${pva.actualMinutes} min ejecutados (sin meta de tiempo)`}
          </p>
        </div>

        {/* 3. Distancia & Carga Semanal (Real vs Planificado) */}
        <div className="rounded-xl bg-muted/60 p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
              <Flame className="size-3.5 text-champagne" />
              CARGA &amp; DISTANCIA
            </span>
            <span
              className={cn(
                "rounded-md border px-2 py-0.5 font-mono text-xs font-semibold tabular-nums",
                pctToneClass(
                  pva.loadCompliancePct ?? pva.distanceCompliancePct
                )
              )}
            >
              {formatPct(pva.loadCompliancePct ?? pva.distanceCompliancePct)}
            </span>
          </div>

          <p className="font-display text-2xl font-semibold text-foreground tabular-nums">
            {pva.actualLoadSrpe.toLocaleString("es-CO")}{" "}
            <span className="text-sm font-normal text-muted-foreground">
              /{" "}
              {pva.plannedLoadSrpe > 0
                ? `${pva.plannedLoadSrpe.toLocaleString("es-CO")} UA`
                : "— UA"}
            </span>
          </p>

          <div className="h-1.5 w-full overflow-hidden rounded-full bg-foreground/5">
            <div
              className={cn(
                "h-full rounded-full transition-all duration-500",
                barColorClass(
                  pva.loadCompliancePct ?? pva.distanceCompliancePct
                )
              )}
              style={{
                width: `${clampBar(
                  pva.loadCompliancePct ?? pva.distanceCompliancePct
                )}%`,
              }}
            />
          </div>

          <p className="text-[11px] text-muted-foreground tabular-nums">
            Distancia total: {pva.actualDistanceKm.toFixed(2)} km /{" "}
            {pva.plannedDistanceKm > 0
              ? `${pva.plannedDistanceKm.toFixed(2)} km (${formatPct(pva.distanceCompliancePct)})`
              : "0.00 km plan."}
          </p>
        </div>

        {/* 4. Relación Carga Aguda : Crónica (7d vs 28d) */}
        <div className="rounded-xl bg-muted/60 p-4 space-y-2.5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
              <Activity className="size-3.5 text-slate-tone" />
              AGUDA : CRÓNICA (sRPE)
            </span>
            <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
              7d / 28d
            </span>
          </div>

          <p className="font-display text-2xl font-semibold text-foreground tabular-nums">
            {kpis.acuteChronicRatio !== null
              ? kpis.acuteChronicRatio.toFixed(2)
              : "—"}
          </p>

          <p className="text-[11px] text-muted-foreground tabular-nums">
            Aguda 7d: {kpis.acuteLoad7d.toLocaleString("es-CO")} UA · Crónica:{" "}
            {kpis.chronicLoadWeeklyAvg.toLocaleString("es-CO")} UA/sem
          </p>
        </div>
      </div>

      {/* Desglose por disciplina: Planificado vs. Real */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
        <DisciplineComparisonCard
          row={pva.byDiscipline.bike}
          icon={Bike}
          accentColor="text-umber"
          barColor="bg-champagne"
          extraFooter={
            <div className="flex flex-wrap items-center justify-between gap-1.5 font-mono text-[11px]">
              <span className="inline-flex items-center gap-1 text-champagne">
                <Gauge className="size-3" />
                Evolution Pro:
              </span>
              {evo.sessionsCount > 0 ? (
                <span className="text-foreground tabular-nums">
                  {evo.sessionsCount} ses. · {evo.distanceKm.toFixed(2)} km
                  {evo.avgCadenceRpm !== null ? ` · ${evo.avgCadenceRpm} rpm` : ""}
                  {evo.avgSpeedKmh !== null ? ` · ${evo.avgSpeedKmh} km/h` : ""}
                  {evo.totalCaloriesKcal > 0
                    ? ` · ${evo.totalCaloriesKcal} kcal`
                    : ""}
                  {evo.latestResistanceLevel
                    ? ` · ${evo.latestResistanceLevel}`
                    : ""}
                </span>
              ) : (
                <span className="text-muted-foreground">0 sesiones indoor</span>
              )}
            </div>
          }
        />

        <DisciplineComparisonCard
          row={pva.byDiscipline.run}
          icon={Footprints}
          accentColor="text-moss"
          barColor="bg-moss"
          extraFooter={
            <div className="flex items-center justify-between font-mono text-[11px]">
              <span>Meta 5150: 10.0 km</span>
              <span className="text-foreground tabular-nums">
                Carga: {pva.byDiscipline.run.actualLoadSrpe} /{" "}
                {pva.byDiscipline.run.plannedLoadSrpe} UA
              </span>
            </div>
          }
        />

        <DisciplineComparisonCard
          row={pva.byDiscipline.swim}
          icon={Waves}
          accentColor="text-slate-tone"
          barColor="bg-slate-tone"
          extraFooter={
            <div className="flex items-center justify-between font-mono text-[11px]">
              <span>Meta 5150: 1,500 m</span>
              <span className="text-foreground tabular-nums">
                Carga: {pva.byDiscipline.swim.actualLoadSrpe} /{" "}
                {pva.byDiscipline.swim.plannedLoadSrpe} UA
              </span>
            </div>
          }
        />

        <DisciplineComparisonCard
          row={pva.byDiscipline.gym}
          icon={Dumbbell}
          accentColor="text-champagne"
          barColor="bg-champagne"
          extraFooter={
            hasBricks ? (
              <div className="flex items-center justify-between font-mono text-[11px]">
                <span className="text-burgundy">Bricks (Transición):</span>
                <span className="text-foreground tabular-nums">
                  {brickRow.actualActivitiesCount}/{brickRow.plannedSessions} ses. ·{" "}
                  {brickRow.actualMinutes}/{brickRow.plannedMinutes} min
                </span>
              </div>
            ) : (
              <div className="flex items-center justify-between font-mono text-[11px]">
                <span>Fuerza &amp; Prehab Tobillo</span>
                <span className="text-foreground tabular-nums">
                  {pva.byDiscipline.gym.actualActivitiesCount} completadas
                </span>
              </div>
            )
          }
        />
      </div>
    </section>
  );
}

