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
  if (pct === null) return "text-[#8f96a3] border-white/10 bg-white/[0.03]";
  if (pct >= 80) return "text-[#7fa088] border-[#7fa088]/30 bg-[#7fa088]/10";
  if (pct >= 50) return "text-[#c7b59d] border-[#c7b59d]/30 bg-[#c7b59d]/12";
  return "text-[#b08a76] border-[#b08a76]/30 bg-[#b08a76]/12";
}

function barColorClass(pct: number | null): string {
  if (pct === null || pct === 0) return "bg-white/15";
  if (pct >= 80) return "bg-[#7fa088]";
  if (pct >= 50) return "bg-[#c7b59d]";
  return "bg-[#b08a76]";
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
    <div className="rounded-xl border border-white/5 bg-[#181c24] p-4 flex flex-col justify-between space-y-3.5 transition-colors hover:border-white/10">
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span
              className={cn(
                "flex size-7 items-center justify-center rounded-lg border border-white/10 bg-[#13161d]",
                accentColor
              )}
            >
              <Icon className="size-3.5" />
            </span>
            <div>
              <h3 className="font-display text-sm font-semibold text-[#e6e7ee]">
                {row.label}
              </h3>
              <p className="font-mono text-[10px] text-[#8f96a3] tabular-nums">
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
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/5">
          <div
            className={cn("h-full rounded-full transition-all duration-500", barColor)}
            style={{ width: `${clampBar(row.compliancePct)}%` }}
          />
        </div>

        {/* Métricas comparadas (Real vs Planificado) */}
        <div className="grid grid-cols-2 gap-2 pt-0.5 text-xs">
          <div className="rounded-lg border border-white/5 bg-[#13161d]/70 px-2.5 py-2">
            <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-[#8f96a3]">
              TIEMPO (REAL / PLAN)
            </p>
            <p className="mt-1 font-mono text-xs font-semibold text-[#e6e7ee] tabular-nums">
              {actualTimeLabel}{" "}
              <span className="font-normal text-[#8f96a3]">
                / {plannedTimeLabel}
              </span>
            </p>
          </div>

          {hasDistance ? (
            <div className="rounded-lg border border-white/5 bg-[#13161d]/70 px-2.5 py-2">
              <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-[#8f96a3]">
                DISTANCIA (REAL / PLAN)
              </p>
              <p className="mt-1 font-mono text-xs font-semibold text-[#e6e7ee] tabular-nums">
                {actualDistLabel}{" "}
                <span className="font-normal text-[#8f96a3]">
                  / {plannedDistLabel}
                </span>
              </p>
            </div>
          ) : (
            <div className="rounded-lg border border-white/5 bg-[#13161d]/70 px-2.5 py-2">
              <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-[#8f96a3]">
                CARGA sRPE (REAL / PLAN)
              </p>
              <p className="mt-1 font-mono text-xs font-semibold text-[#e6e7ee] tabular-nums">
                {row.actualLoadSrpe} UA{" "}
                <span className="font-normal text-[#8f96a3]">
                  / {row.plannedLoadSrpe} UA
                </span>
              </p>
            </div>
          )}
        </div>
      </div>

      {extraFooter && (
        <div className="pt-2 border-t border-white/5 text-[11px] text-[#8f96a3]">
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
    <section className="rounded-2xl border border-white/5 bg-[#13161d] p-5 sm:p-7 space-y-6">
      {/* Cabecera editorial */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between border-b border-white/5 pb-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-[#c7b59d]">
            <span className="size-1.5 rounded-full bg-[#c7b59d]" />
            <span>CONTROL DE CARGA · PLANIFICADO VS. REAL (LUN–DOM)</span>
          </div>
          <h2 className="font-display text-xl sm:text-2xl font-semibold tracking-tight text-[#e6e7ee]">
            Cumplimiento Semanal &amp; Volumen Ejecutado
          </h2>
          <p className="text-xs text-[#8f96a3]">
            Comparativa en tiempo real entre tu plan del microciclo y las sesiones registradas rumbo al 5150 Cartagena.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          <Link
            href="/calendar"
            className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#8f96a3] hover:text-[#e6e7ee] transition-colors"
          >
            Calendario →
          </Link>
          <span className="text-white/15">|</span>
          <Link
            href="/report"
            className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#c7b59d] hover:underline"
          >
            Reporte Coach IA →
          </Link>
        </div>
      </div>

      {/* 4 Tarjetas Maestras: Sesiones, Tiempo, Distancia/Carga y Ratio A:C */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {/* 1. Sesiones y % de Cumplimiento */}
        <div className="rounded-xl border border-white/5 bg-[#181c24] p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#8f96a3]">
              <CheckCircle2 className="size-3.5 text-[#7fa088]" />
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
            <p className="font-display text-2xl font-semibold text-[#e6e7ee] tabular-nums">
              {pva.completedPlanSessionsCount}{" "}
              <span className="text-sm font-normal text-[#8f96a3]">
                / {pva.plannedSessionsCount} ses.
              </span>
            </p>
            <span className="font-mono text-[11px] text-[#8f96a3] tabular-nums">
              {pva.actualActivitiesCount} reg.
            </span>
          </div>

          <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/5">
            <div
              className={cn(
                "h-full rounded-full transition-all duration-500",
                barColorClass(pva.sessionCompliancePct)
              )}
              style={{ width: `${clampBar(pva.sessionCompliancePct)}%` }}
            />
          </div>

          <p className="text-[11px] text-[#8f96a3] tabular-nums">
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
        <div className="rounded-xl border border-white/5 bg-[#181c24] p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#8f96a3]">
              <Clock className="size-3.5 text-[#c7b59d]" />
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

          <p className="font-display text-2xl font-semibold text-[#e6e7ee] tabular-nums">
            {formatMinutes(pva.actualMinutes, pva.actualSecondsRemainder)}{" "}
            <span className="text-sm font-normal text-[#8f96a3]">
              / {formatMinutes(pva.plannedMinutes)}
            </span>
          </p>

          <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/5">
            <div
              className={cn(
                "h-full rounded-full transition-all duration-500",
                barColorClass(pva.durationCompliancePct)
              )}
              style={{ width: `${clampBar(pva.durationCompliancePct)}%` }}
            />
          </div>

          <p className="text-[11px] text-[#8f96a3] tabular-nums">
            {pva.plannedMinutes > 0
              ? `${pva.actualMinutes} min ejecutados de ${pva.plannedMinutes} min objetivo`
              : `${pva.actualMinutes} min ejecutados (sin meta de tiempo)`}
          </p>
        </div>

        {/* 3. Distancia & Carga Semanal (Real vs Planificado) */}
        <div className="rounded-xl border border-white/5 bg-[#181c24] p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#8f96a3]">
              <Flame className="size-3.5 text-[#c7b59d]" />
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

          <p className="font-display text-2xl font-semibold text-[#e6e7ee] tabular-nums">
            {pva.actualLoadSrpe.toLocaleString("es-CO")}{" "}
            <span className="text-sm font-normal text-[#8f96a3]">
              /{" "}
              {pva.plannedLoadSrpe > 0
                ? `${pva.plannedLoadSrpe.toLocaleString("es-CO")} UA`
                : "— UA"}
            </span>
          </p>

          <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/5">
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

          <p className="text-[11px] text-[#8f96a3] tabular-nums">
            Distancia total: {pva.actualDistanceKm.toFixed(2)} km /{" "}
            {pva.plannedDistanceKm > 0
              ? `${pva.plannedDistanceKm.toFixed(2)} km (${formatPct(pva.distanceCompliancePct)})`
              : "0.00 km plan."}
          </p>
        </div>

        {/* 4. Relación Carga Aguda : Crónica (7d vs 28d) */}
        <div className="rounded-xl border border-white/5 bg-[#181c24] p-4 space-y-2.5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#8f96a3]">
              <Activity className="size-3.5 text-[#8fa3c0]" />
              AGUDA : CRÓNICA (sRPE)
            </span>
            <span className="font-mono text-[11px] text-[#8f96a3] tabular-nums">
              7d / 28d
            </span>
          </div>

          <p className="font-display text-2xl font-semibold text-[#e6e7ee] tabular-nums">
            {kpis.acuteChronicRatio !== null
              ? kpis.acuteChronicRatio.toFixed(2)
              : "—"}
          </p>

          <p className="text-[11px] text-[#8f96a3] tabular-nums">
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
          accentColor="text-[#b08a76]"
          barColor="bg-[#c7b59d]"
          extraFooter={
            <div className="flex flex-wrap items-center justify-between gap-1.5 font-mono text-[10px]">
              <span className="inline-flex items-center gap-1 text-[#c7b59d]">
                <Gauge className="size-3" />
                Evolution Pro:
              </span>
              {evo.sessionsCount > 0 ? (
                <span className="text-[#e6e7ee] tabular-nums">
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
                <span className="text-[#8f96a3]">0 sesiones indoor</span>
              )}
            </div>
          }
        />

        <DisciplineComparisonCard
          row={pva.byDiscipline.run}
          icon={Footprints}
          accentColor="text-[#7fa088]"
          barColor="bg-[#7fa088]"
          extraFooter={
            <div className="flex items-center justify-between font-mono text-[10px]">
              <span>Meta 5150: 10.0 km</span>
              <span className="text-[#e6e7ee] tabular-nums">
                Carga: {pva.byDiscipline.run.actualLoadSrpe} /{" "}
                {pva.byDiscipline.run.plannedLoadSrpe} UA
              </span>
            </div>
          }
        />

        <DisciplineComparisonCard
          row={pva.byDiscipline.swim}
          icon={Waves}
          accentColor="text-[#8fa3c0]"
          barColor="bg-[#8fa3c0]"
          extraFooter={
            <div className="flex items-center justify-between font-mono text-[10px]">
              <span>Meta 5150: 1,500 m</span>
              <span className="text-[#e6e7ee] tabular-nums">
                Carga: {pva.byDiscipline.swim.actualLoadSrpe} /{" "}
                {pva.byDiscipline.swim.plannedLoadSrpe} UA
              </span>
            </div>
          }
        />

        <DisciplineComparisonCard
          row={pva.byDiscipline.gym}
          icon={Dumbbell}
          accentColor="text-[#c7b59d]"
          barColor="bg-[#c7b59d]"
          extraFooter={
            hasBricks ? (
              <div className="flex items-center justify-between font-mono text-[10px]">
                <span className="text-[#c2707f]">Bricks (Transición):</span>
                <span className="text-[#e6e7ee] tabular-nums">
                  {brickRow.actualActivitiesCount}/{brickRow.plannedSessions} ses. ·{" "}
                  {brickRow.actualMinutes}/{brickRow.plannedMinutes} min
                </span>
              </div>
            ) : (
              <div className="flex items-center justify-between font-mono text-[10px]">
                <span>Fuerza &amp; Prehab Tobillo</span>
                <span className="text-[#e6e7ee] tabular-nums">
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

