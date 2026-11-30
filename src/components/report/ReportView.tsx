"use client";

import * as React from "react";
import Link from "next/link";
import {
  Activity,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  Download,
  FileCode2,
  FileText,
  Flame,
  Footprints,
  Gauge,
  Sparkles,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { formatMinutes } from "@/lib/dashboard-metrics";
import { ANKLE_STATUS_CONFIG } from "@/lib/wellness";
import { cn } from "@/lib/utils";
import type { WeeklyReportSummary } from "@/lib/weekly-report";

export interface ReportViewProps {
  summary: WeeklyReportSummary;
  markdown: string;
  jsonString: string;
  weekLabel: string;
  prevWeekISO: string;
  currentWeekISO: string;
  nextWeekISO: string;
  isCurrentWeek: boolean;
}

type FormatTab = "markdown" | "json";

export function ReportView({
  summary,
  markdown,
  jsonString,
  weekLabel,
  prevWeekISO,
  currentWeekISO,
  nextWeekISO,
  isCurrentWeek,
}: ReportViewProps) {
  const [activeTab, setActiveTab] = React.useState<FormatTab>("markdown");
  const [copiedTarget, setCopiedTarget] = React.useState<FormatTab | null>(null);

  const handleCopy = async (target: FormatTab) => {
    const content = target === "markdown" ? markdown : jsonString;
    try {
      await navigator.clipboard.writeText(content);
      setCopiedTarget(target);
      setTimeout(() => {
        setCopiedTarget((curr) => (curr === target ? null : curr));
      }, 2200);
    } catch {
      // Fallback silencioso si el navegador bloquea clipboard
    }
  };

  const handleDownload = () => {
    const isMd = activeTab === "markdown";
    const content = isMd ? markdown : jsonString;
    const ext = isMd ? "md" : "json";
    const mime = isMd ? "text/markdown;charset=utf-8" : "application/json;charset=utf-8";
    const filename = `reporte-5150-${summary.week.startISO}-a-${summary.week.endISO}.${ext}`;

    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const {
    plannedVsActual: pva,
    compliance,
    trainingLoadAndVolume: vol,
    wellness,
    athlete,
  } = summary;
  const evo = pva.evolutionPro;
  const dominantAnkleCfg = wellness.dominantAnkleStatus
    ? ANKLE_STATUS_CONFIG[wellness.dominantAnkleStatus]
    : null;

  const fmtPct = (v: number | null) => (v !== null ? `${v}%` : "—");

  return (
    <div className="space-y-6">
      {/* Encabezado y selector de semana */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-border pb-4">
        <div className="flex items-center gap-3">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-primary/20 bg-primary/10 text-primary">
            <Sparkles className="size-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
                Reporte Coach IA
              </h1>
              {athlete.activePhase && (
                <Badge variant="outline" className="text-xs">
                  Etapa {athlete.activePhase.order}: {athlete.activePhase.name}
                </Badge>
              )}
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground">
              Consolidación semanal Planificado vs. Real en Markdown y JSON lista para tu entrenador IA
            </p>
          </div>
        </div>

        {/* Navegación de semana Lunes → Domingo */}
        <div className="flex flex-wrap items-center gap-1.5">
          <Link
            href={`/report?week=${prevWeekISO}`}
            className={buttonVariants({ variant: "outline", size: "sm" })}
            aria-label="Semana anterior"
          >
            <ChevronLeft className="size-4" />
            <span>Semana anterior</span>
          </Link>
          <Link
            href={`/report?week=${currentWeekISO}`}
            className={cn(
              buttonVariants({
                variant: isCurrentWeek ? "default" : "outline",
                size: "sm",
              })
            )}
          >
            <span>Semana actual</span>
          </Link>
          <Link
            href={`/report?week=${nextWeekISO}`}
            className={buttonVariants({ variant: "outline", size: "sm" })}
            aria-label="Semana siguiente"
          >
            <span>Siguiente</span>
            <ChevronRight className="size-4" />
          </Link>
        </div>
      </div>

      {/* Barra informativa del rango seleccionado */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card px-4 py-2.5 text-xs sm:text-sm">
        <div className="flex items-center gap-2 font-medium text-foreground">
          <span>Microciclo (Lun – Dom):</span>
          <span className="font-semibold text-primary tabular-nums">{weekLabel}</span>
          <span className="text-muted-foreground tabular-nums">
            ({summary.week.startISO} → {summary.week.endISO})
          </span>
        </div>
        <div className="text-xs text-muted-foreground tabular-nums">
          Faltan <strong className="text-foreground">{athlete.daysToRace}</strong> días para{" "}
          {athlete.targetRaceName}
        </div>
      </div>

      {/* 4 Tarjetas resumen rápidas: Planificado vs. Real */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {/* Cumplimiento de sesiones */}
        <Card className="p-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span className="font-medium">Cumplimiento Sesiones</span>
            <CheckCircle2 className="size-4 text-primary" />
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <div className="text-2xl font-bold tracking-tight text-foreground tabular-nums">
              {fmtPct(compliance.compliancePct)}
            </div>
            <span className="font-mono text-xs text-muted-foreground tabular-nums">
              {compliance.completed}/{compliance.plannedTotal} plan.
            </span>
          </div>
          <p className="text-xs text-muted-foreground tabular-nums">
            {compliance.completed} completadas · {compliance.partial} parciales ·{" "}
            {compliance.skipped} omitidas · {pva.actualActivitiesCount} reg.
          </p>
        </Card>

        {/* Tiempo Real vs Planificado */}
        <Card className="p-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span className="font-medium">Tiempo (Real / Plan)</span>
            <Clock className="size-4 text-primary" />
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <div className="text-2xl font-bold tracking-tight text-foreground tabular-nums">
              {formatMinutes(pva.actualMinutes, pva.actualSecondsRemainder)}
            </div>
            <span className="font-mono text-xs font-semibold text-primary tabular-nums">
              {fmtPct(pva.durationCompliancePct)}
            </span>
          </div>
          <p className="text-xs text-muted-foreground tabular-nums">
            Objetivo: {formatMinutes(pva.plannedMinutes)} ({pva.actualMinutes}/
            {pva.plannedMinutes} min)
          </p>
        </Card>

        {/* Carga sRPE & Distancia Real vs Planificada */}
        <Card className="p-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span className="font-medium">Carga sRPE &amp; Distancia</span>
            <Flame className="size-4 text-primary" />
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <div className="text-2xl font-bold tracking-tight text-foreground tabular-nums">
              {pva.actualLoadSrpe}{" "}
              <span className="text-xs font-normal text-muted-foreground">
                / {pva.plannedLoadSrpe > 0 ? pva.plannedLoadSrpe : "—"} UA
              </span>
            </div>
            <span className="font-mono text-xs font-semibold text-primary tabular-nums">
              {fmtPct(pva.loadCompliancePct ?? pva.distanceCompliancePct)}
            </span>
          </div>
          <p className="text-xs text-muted-foreground tabular-nums">
            Dist: {pva.actualDistanceKm.toFixed(2)} / {pva.plannedDistanceKm.toFixed(2)} km (
            {fmtPct(pva.distanceCompliancePct)})
          </p>
        </Card>

        {/* Semáforo de tobillos */}
        <Card className="p-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span className="font-medium">Semáforo de tobillos</span>
            <Footprints className="size-4 text-primary" />
          </div>
          <div className="flex items-center gap-2">
            {dominantAnkleCfg ? (
              <span
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold",
                  dominantAnkleCfg.badgeClass
                )}
              >
                <span className={cn("size-2 rounded-full", dominantAnkleCfg.dotClass)} />
                {dominantAnkleCfg.label}
              </span>
            ) : (
              <span className="text-2xl font-bold text-foreground">—</span>
            )}
          </div>
          <p className="text-xs text-muted-foreground tabular-nums">
            V: {wellness.ankleCounts.green}d · A: {wellness.ankleCounts.yellow}d · R:{" "}
            {wellness.ankleCounts.red}d ({wellness.daysLogged}/7 días)
          </p>
        </Card>
      </div>

      {/* Desglose Planificado vs. Real por disciplina, Evolution Pro/Fuerza y Bienestar */}
      <div className="grid gap-3 md:grid-cols-3">
        <Card className="p-4 space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            <Activity className="size-3.5 text-primary" />
            <span>Planificado vs. Real por Disciplina</span>
          </div>
          <ul className="space-y-1.5 text-xs text-muted-foreground tabular-nums">
            {(["bike", "run", "swim", "gym"] as const).map((key) => {
              const row = pva.byDiscipline[key];
              const distText =
                row.unit === "sesiones"
                  ? `${row.actualActivitiesCount}/${row.plannedSessions} ses.`
                  : row.unit === "km"
                    ? `${row.actualDistance.toFixed(2)}/${row.plannedDistance.toFixed(2)} km`
                    : `${row.actualDistance}/${row.plannedDistance} ${row.unit}`;
              return (
                <li
                  key={key}
                  className="flex items-center justify-between gap-2"
                >
                  <span>
                    {row.label} ({row.completedPlanSessions}/{row.plannedSessions}):
                  </span>
                  <strong className="text-foreground">
                    {distText} · {row.actualMinutes}/{row.plannedMinutes}m (
                    {fmtPct(row.compliancePct)})
                  </strong>
                </li>
              );
            })}
            {(pva.byDiscipline.brick.plannedSessions > 0 ||
              vol.bricks.sessions > 0) && (
              <li className="flex items-center justify-between gap-2">
                <span>
                  Bricks ({pva.byDiscipline.brick.completedPlanSessions}/
                  {pva.byDiscipline.brick.plannedSessions}):
                </span>
                <strong className="text-foreground">
                  {pva.byDiscipline.brick.actualMinutes}/
                  {pva.byDiscipline.brick.plannedMinutes}m (
                  {fmtPct(pva.byDiscipline.brick.compliancePct)})
                </strong>
              </li>
            )}
          </ul>
        </Card>

        <Card className="p-4 space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            <Gauge className="size-3.5 text-primary" />
            <span>Evolution Pro &amp; Fuerza</span>
          </div>
          <ul className="space-y-1.5 text-xs text-muted-foreground tabular-nums">
            <li className="flex justify-between gap-2">
              <span>Ciclismo Indoor (Evolution Pro):</span>
              <strong className="text-foreground">
                {evo.sessionsCount} ses. · {evo.distanceKm.toFixed(2)} km ·{" "}
                {formatMinutes(evo.durationMin, evo.durationSecRemainder)}
              </strong>
            </li>
            <li className="flex justify-between gap-2">
              <span>Consola (RPM / Vel. / Cal):</span>
              <strong className="text-foreground">
                {evo.avgCadenceRpm !== null ? `${evo.avgCadenceRpm} rpm` : "—"} ·{" "}
                {evo.avgSpeedKmh !== null ? `${evo.avgSpeedKmh} km/h` : "—"} ·{" "}
                {evo.totalCaloriesKcal > 0 ? `${evo.totalCaloriesKcal} kcal` : "—"}
                {evo.latestResistanceLevel ? ` · ${evo.latestResistanceLevel}` : ""}
              </strong>
            </li>
            <li className="flex justify-between gap-2">
              <span>Gimnasio (Sesiones / Series):</span>
              <strong className="text-foreground">
                {summary.strength.sessionsCount} ses. · {summary.strength.totalSets} series (
                {summary.strength.totalVolumeKg} kg)
              </strong>
            </li>
          </ul>
        </Card>

        <Card className="p-4 space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            <Footprints className="size-3.5 text-primary" />
            <span>Promedios de Bienestar</span>
          </div>
          <ul className="space-y-1.5 text-xs text-muted-foreground tabular-nums">
            <li className="flex justify-between">
              <span>Sueño promedio:</span>
              <strong className="text-foreground">
                {wellness.avgSleepHours !== null ? `${wellness.avgSleepHours} h` : "—"} (calidad{" "}
                {wellness.avgSleepQuality !== null ? `${wellness.avgSleepQuality}/5` : "—"})
              </strong>
            </li>
            <li className="flex justify-between">
              <span>Fatiga / Dolor muscular:</span>
              <strong className="text-foreground">
                {wellness.avgFatigue !== null ? `${wellness.avgFatigue}/10` : "—"} ·{" "}
                {wellness.avgSoreness !== null ? `${wellness.avgSoreness}/10` : "—"}
              </strong>
            </li>
            <li className="flex justify-between">
              <span>Peso / FC reposo:</span>
              <strong className="text-foreground">
                {wellness.latestWeightKg !== null ? `${wellness.latestWeightKg} kg` : "—"} ·{" "}
                {wellness.avgRestingHr !== null ? `${wellness.avgRestingHr} ppm` : "—"}
              </strong>
            </li>
          </ul>
        </Card>
      </div>

      {/* Panel de exportación Markdown / JSON */}
      <Card className="p-4 space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-border pb-3">
          {/* Tabs Markdown / JSON */}
          <div
            className="inline-flex rounded-lg border border-border bg-muted/40 p-1"
            role="tablist"
            aria-label="Formato de previsualización del reporte"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "markdown"}
              onClick={() => setActiveTab("markdown")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer",
                activeTab === "markdown"
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <FileText className="size-3.5" />
              <span>Markdown</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "json"}
              onClick={() => setActiveTab("json")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer",
                activeTab === "json"
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <FileCode2 className="size-3.5" />
              <span>JSON</span>
            </button>
          </div>

          {/* Botones de acción en 1 clic */}
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant={copiedTarget === "markdown" ? "default" : "outline"}
              onClick={() => handleCopy("markdown")}
            >
              {copiedTarget === "markdown" ? (
                <>
                  <Check className="size-4" />
                  <span>Copiado</span>
                </>
              ) : (
                <>
                  <Copy className="size-4" />
                  <span>Copiar Markdown</span>
                </>
              )}
            </Button>

            <Button
              type="button"
              size="sm"
              variant={copiedTarget === "json" ? "default" : "outline"}
              onClick={() => handleCopy("json")}
            >
              {copiedTarget === "json" ? (
                <>
                  <Check className="size-4" />
                  <span>Copiado</span>
                </>
              ) : (
                <>
                  <Copy className="size-4" />
                  <span>Copiar JSON</span>
                </>
              )}
            </Button>

            <Button type="button" size="sm" onClick={handleDownload}>
              <Download className="size-4" />
              <span>
                Descargar archivo ({activeTab === "markdown" ? ".md" : ".json"})
              </span>
            </Button>
          </div>
        </div>

        {/* Vista previa del contenido */}
        <pre
          aria-label={
            activeTab === "markdown"
              ? "Previsualización del reporte en Markdown"
              : "Previsualización del reporte en JSON"
          }
          className="max-h-[540px] overflow-auto rounded-xl border border-border bg-muted/30 p-4 font-mono text-xs leading-relaxed text-foreground whitespace-pre-wrap break-words tabular-nums"
        >
          {activeTab === "markdown" ? markdown : jsonString}
        </pre>
      </Card>
    </div>
  );
}
