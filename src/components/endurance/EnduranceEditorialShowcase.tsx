"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Activity,
  Bike,
  Calendar,
  Footprints,
  Gauge,
  SlidersHorizontal,
  Waves,
  Wind,
} from "lucide-react";
import {
  Area,
  AreaChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
} from "recharts";
import { cn } from "@/lib/utils";
import type {
  CompletedActivity,
  PlannedSession,
  TrainingPhase,
  TrainingZone,
} from "@/types/database";

type DisciplineFilter = "all" | "bike" | "run" | "swim";

export interface TsbPoint {
  label: string;
  tsb: number;
}

interface EnduranceEditorialShowcaseProps {
  activities: CompletedActivity[];
  activePhase: TrainingPhase | null;
  trainingZones?: TrainingZone[];
  tsbValue: number | null;
  tsbSeries: TsbPoint[];
  weekRunKm: number;
  volumeDistribution: {
    totalHoursLabel: string;
    bikePct: number;
    bikeHoursLabel: string;
    runPct: number;
    runHoursLabel: string;
    swimPct: number;
    swimHoursLabel: string;
  };
  plannedBikeSession?: PlannedSession | null;
  plannedRunSession?: PlannedSession | null;
  plannedSwimSession?: PlannedSession | null;
  onSelectDiscipline?: (discipline: "run" | "bike" | "swim") => void;
}

function formatPace(secPerUnit: number | null): string | null {
  if (!secPerUnit || secPerUnit <= 0) return null;
  const m = Math.floor(secPerUnit / 60);
  const s = Math.round(secPerUnit % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

function getConfiguredZoneSummary(
  zones: TrainingZone[],
  discipline: "run" | "bike" | "swim"
): {
  metric: string | null;
  hr: string | null;
  rpe: string | null;
  calibrationTest: string | null;
} {
  const found = zones.find((z) => z.discipline === discipline);
  if (!found || !Array.isArray(found.zones)) {
    return { metric: null, hr: null, rpe: null, calibrationTest: null };
  }
  const z2 = found.zones.find(
    (e) =>
      e.zone === "Z2" &&
      Boolean(
        e.metric_range?.trim() || e.hr_range?.trim() || e.rpe_range?.trim()
      )
  );
  const preferred =
    z2 ??
    found.zones.find((e) =>
      Boolean(
        e.metric_range?.trim() || e.hr_range?.trim() || e.rpe_range?.trim()
      )
    );

  return {
    metric: preferred?.metric_range?.trim() || null,
    hr: preferred?.hr_range?.trim() || null,
    rpe: preferred?.rpe_range?.trim() || null,
    calibrationTest: found.calibration_test?.trim() || null,
  };
}

export function EnduranceEditorialShowcase({
  activities,
  activePhase,
  trainingZones = [],
  tsbValue,
  tsbSeries,
  weekRunKm,
  volumeDistribution,
  plannedBikeSession = null,
  plannedRunSession = null,
  plannedSwimSession = null,
  onSelectDiscipline,
}: EnduranceEditorialShowcaseProps) {
  const [filter, setFilter] = React.useState<DisciplineFilter>("all");

  // Métricas reales calculadas del historial reciente de cada disciplina
  const bikeActs = activities.filter((a) => a.discipline === "bike");
  const runActs = activities.filter((a) => a.discipline === "run");
  const swimActs = activities.filter((a) => a.discipline === "swim");

  const bikeZone = getConfiguredZoneSummary(trainingZones, "bike");
  const runZone = getConfiguredZoneSummary(trainingZones, "run");
  const swimZone = getConfiguredZoneSummary(trainingZones, "swim");

  const bikeTargetDist =
    plannedBikeSession?.target_distance_km != null
      ? Number(plannedBikeSession.target_distance_km).toFixed(2)
      : "40.00";

  const runTargetDist =
    plannedRunSession?.target_distance_km != null
      ? Number(plannedRunSession.target_distance_km).toFixed(2)
      : "10.00";

  const swimTargetDist =
    plannedSwimSession?.target_distance_km != null
      ? Number(plannedSwimSession.target_distance_km).toFixed(2)
      : "1.50";

  const avgBikeSpeed =
    bikeActs.filter((a) => a.avg_speed_kmh).length > 0
      ? (
          bikeActs.reduce((acc, a) => acc + Number(a.avg_speed_kmh ?? 0), 0) /
          bikeActs.filter((a) => a.avg_speed_kmh).length
        ).toFixed(1)
      : null;

  const avgBikeCadence =
    bikeActs.filter((a) => a.avg_cadence).length > 0
      ? Math.round(
          bikeActs.reduce((acc, a) => acc + Number(a.avg_cadence ?? 0), 0) /
            bikeActs.filter((a) => a.avg_cadence).length
        )
      : null;

  const avgBikeRpe =
    bikeActs.filter((a) => a.rpe).length > 0
      ? (
          bikeActs.reduce((acc, a) => acc + Number(a.rpe ?? 0), 0) /
          bikeActs.filter((a) => a.rpe).length
        ).toFixed(1)
      : null;

  const avgBikeCalories =
    bikeActs.filter((a) => a.calories_kcal != null && a.calories_kcal > 0)
      .length > 0
      ? Math.round(
          bikeActs.reduce((acc, a) => acc + Number(a.calories_kcal ?? 0), 0) /
            bikeActs.filter(
              (a) => a.calories_kcal != null && a.calories_kcal > 0
            ).length
        )
      : null;

  const latestBikeResistance =
    bikeActs.find((a) => a.resistance_level?.trim())?.resistance_level?.trim() ??
    null;

  const bikeTargetRpe =
    plannedBikeSession?.target_rpe != null
      ? String(plannedBikeSession.target_rpe)
      : avgBikeRpe ?? bikeZone.rpe ?? null;

  const avgRunPaceSec =
    runActs.filter((a) => a.avg_pace_sec_km).length > 0
      ? runActs.reduce((acc, a) => acc + Number(a.avg_pace_sec_km ?? 0), 0) /
        runActs.filter((a) => a.avg_pace_sec_km).length
      : null;

  const avgRunHr =
    runActs.filter((a) => a.avg_hr).length > 0
      ? Math.round(
          runActs.reduce((acc, a) => acc + Number(a.avg_hr ?? 0), 0) /
            runActs.filter((a) => a.avg_hr).length
        )
      : null;

  const avgRunCadence =
    runActs.filter((a) => a.avg_cadence).length > 0
      ? Math.round(
          runActs.reduce((acc, a) => acc + Number(a.avg_cadence ?? 0), 0) /
            runActs.filter((a) => a.avg_cadence).length
        )
      : null;

  const avgSwimPaceSec =
    swimActs.filter((a) => a.avg_pace_sec_km).length > 0
      ? (swimActs.reduce((acc, a) => acc + Number(a.avg_pace_sec_km ?? 0), 0) /
          swimActs.filter((a) => a.avg_pace_sec_km).length) /
        10
      : null;

  const avgSwimCadence =
    swimActs.filter((a) => a.avg_cadence).length > 0
      ? Math.round(
          swimActs.reduce((acc, a) => acc + Number(a.avg_cadence ?? 0), 0) /
            swimActs.filter((a) => a.avg_cadence).length
        )
      : null;

  const hasTsb = tsbValue !== null && tsbValue !== undefined;
  const tsbFormatted = hasTsb
    ? tsbValue >= 0
      ? `+${tsbValue}`
      : `${tsbValue}`
    : null;
  const tsbStatus = hasTsb
    ? tsbValue >= -5
      ? "Óptimo"
      : "Carga Alta"
    : "Sin datos";

  const pills: { key: DisciplineFilter; label: string }[] = [
    { key: "all", label: "Vista Integral" },
    { key: "bike", label: "Ciclismo (40 km)" },
    { key: "run", label: "Carrera (10 km)" },
    { key: "swim", label: "Natación (1.5 km)" },
  ];

  const handlePillClick = (key: DisciplineFilter) => {
    setFilter(key);
    if (key !== "all" && onSelectDiscipline) {
      onSelectDiscipline(key);
    }
  };

  return (
    <div className="space-y-6">
      {/* Cabecera editorial + 3 KPIs compactos */}
      <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-[0.2em] text-[#c7b59d]">
            <span className="size-1.5 rounded-full bg-[#c7b59d]" />
            <span>PROGRAMA ÉLITE 5150 - CARTAGENA DE INDIAS</span>
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#e6e7ee]">
            Rendimiento &amp; Disciplinas
          </h1>
          <p className="text-sm text-[#8f96a3]">
            Preparación Triatlón 5150 Cartagena · Métricas y Proyección de Carga
            Aeróbica
          </p>
        </div>

        <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
          <div className="rounded-xl border border-white/5 bg-[#13161d] px-4 py-3">
            <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#8f96a3]">
              DISTANCIA TOTAL
            </p>
            <p className="mt-1 font-display text-lg font-semibold text-[#e6e7ee] tabular-nums">
              51.5 <span className="text-xs font-normal text-[#8f96a3]">km</span>
            </p>
          </div>
          <div className="rounded-xl border border-white/5 bg-[#13161d] px-4 py-3">
            <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#8f96a3]">
              TSB PROYECTADO
            </p>
            <p
              className={cn(
                "mt-1 font-display text-lg font-semibold tabular-nums",
                hasTsb ? "text-[#7fa088]" : "text-[#e6e7ee]"
              )}
            >
              {tsbFormatted ?? "—"}{" "}
              <span
                className={cn(
                  "text-xs font-normal",
                  hasTsb ? "text-[#7fa088]" : "text-[#8f96a3]"
                )}
              >
                {tsbStatus}
              </span>
            </p>
          </div>
          <div className="rounded-xl border border-white/5 bg-[#13161d] px-4 py-3">
            <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#8f96a3]">
              FASE ACTUAL
            </p>
            <p className="mt-1 font-display text-base sm:text-lg font-semibold text-[#e6e7ee] truncate">
              {activePhase?.name || "—"}
            </p>
          </div>
        </div>
      </div>

      {/* Filtros tipo píldora */}
      <div className="flex flex-wrap items-center gap-2">
        {pills.map((pill) => {
          const active = filter === pill.key;
          return (
            <button
              key={pill.key}
              type="button"
              onClick={() => handlePillClick(pill.key)}
              className={cn(
                "rounded-full px-4 py-1.5 text-xs font-medium transition-all border",
                active
                  ? "border-[#c7b59d]/40 bg-[#c7b59d]/15 text-[#c7b59d]"
                  : "border-white/5 bg-[#13161d] text-[#8f96a3] hover:border-white/15 hover:text-[#e6e7ee]"
              )}
            >
              {pill.label}
            </button>
          );
        })}
      </div>

      {/* Tarjetas divididas 50/50 con fotografía */}
      <div className="space-y-5">
        {/* 1. CICLISMO */}
        {(filter === "all" || filter === "bike") && (
          <article className="grid overflow-hidden rounded-2xl border border-white/5 bg-[#13161d] lg:grid-cols-12">
            {/* Fotografía izquierda */}
            <div className="relative min-h-[240px] lg:min-h-[340px] lg:col-span-6 overflow-hidden">
              <Image
                src="/images/disciplines/cycling-road.jpg"
                alt="Ciclismo de ruta 5150 Cartagena"
                fill
                sizes="(min-width: 1024px) 50vw, 100vw"
                className="object-cover object-center"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-[#0c0e13]/30 via-transparent to-[#13161d]" />
              <div className="absolute inset-0 bg-gradient-to-t from-[#13161d] via-transparent to-transparent lg:hidden" />

              <span className="absolute top-4 left-4 inline-flex items-center gap-1.5 rounded-md border border-white/10 bg-[#090b0f]/80 backdrop-blur-md px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#e6e7ee]">
                <Bike className="size-3 text-[#c7b59d]" />
                SEGMENTO 02
              </span>
            </div>

            {/* Panel derecho */}
            <div className="lg:col-span-6 p-6 sm:p-8 flex flex-col justify-between space-y-5">
              <div className="space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="font-display text-xl sm:text-2xl font-semibold text-[#e6e7ee]">
                      Ciclismo · Evolution Pro &amp; Ruta
                    </h2>
                    <p className="mt-1 text-xs text-[#8f96a3]">
                      Control de tiempo, distancia, cadencia (RPM), velocidad y
                      resistencia percibida
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 rounded-md border border-[#7fa088]/25 bg-[#7fa088]/10 px-2.5 py-1 font-mono text-[10px] font-medium text-[#7fa088]">
                    <span className="size-1.5 rounded-full bg-[#7fa088]" />
                    {bikeActs.length > 0
                      ? `${bikeActs.length} salidas reg.`
                      : "Sin salidas aún"}
                  </span>
                </div>

                {/* 4 KPIs reales (Evolution Pro & Ruta) */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <div className="rounded-xl border border-white/5 bg-[#181c24] p-3">
                    <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-[#8f96a3]">
                      DISTANCIA OBJ.
                    </p>
                    <p className="mt-1.5 font-display text-lg font-semibold text-[#e6e7ee] tabular-nums">
                      {bikeTargetDist}{" "}
                      <span className="text-xs font-normal text-[#8f96a3]">
                        km
                      </span>
                    </p>
                  </div>
                  <div className="rounded-xl border border-white/5 bg-[#181c24] p-3">
                    <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-[#8f96a3]">
                      RPM PROMEDIO
                    </p>
                    <p className="mt-1.5 font-display text-lg font-semibold text-[#e6e7ee] tabular-nums">
                      {avgBikeCadence ?? "—"}{" "}
                      <span className="text-xs font-normal text-[#8f96a3]">
                        rpm
                      </span>
                    </p>
                  </div>
                  <div className="rounded-xl border border-white/5 bg-[#181c24] p-3">
                    <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-[#8f96a3]">
                      VEL. PROMEDIO
                    </p>
                    <p className="mt-1.5 font-display text-lg font-semibold text-[#e6e7ee] tabular-nums">
                      {avgBikeSpeed ?? bikeZone.metric ?? "—"}{" "}
                      <span className="text-xs font-normal text-[#8f96a3]">
                        km/h
                      </span>
                    </p>
                  </div>
                  <div className="rounded-xl border border-white/5 bg-[#181c24] p-3">
                    <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-[#8f96a3]">
                      RPE OBJETIVO
                    </p>
                    <p className="mt-1.5 font-display text-lg font-semibold text-[#c7b59d] tabular-nums">
                      {bikeTargetRpe ?? "—"}
                      {bikeTargetRpe && (
                        <span className="text-xs font-normal text-[#8f96a3]">
                          /10
                        </span>
                      )}
                    </p>
                  </div>
                </div>

                {/* 2 Sub-tarjetas */}
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-xl border border-white/5 bg-[#181c24]/70 p-3.5 space-y-1">
                    <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-[#8f96a3]">
                      <Gauge className="size-3 text-[#c7b59d]" />
                      CONSOLA EVOLUTION PRO (RPM / CAL)
                    </div>
                    <p className="font-display text-sm font-semibold text-[#e6e7ee] tabular-nums">
                      {avgBikeCadence !== null
                        ? `${avgBikeCadence} rpm${
                            latestBikeResistance
                              ? ` · ${latestBikeResistance}`
                              : ""
                          }`
                        : latestBikeResistance
                          ? `Resistencia: ${latestBikeResistance}`
                          : "—"}
                    </p>
                    <p className="text-[11px] text-[#8f96a3]">
                      {avgBikeCalories !== null
                        ? `Gasto medio registrado: ${avgBikeCalories} kcal`
                        : "Sin registros de cadencia o calorías aún"}
                    </p>
                  </div>

                  <div className="rounded-xl border border-white/5 bg-[#181c24]/70 p-3.5 space-y-1">
                    <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-[#8f96a3]">
                      <Wind className="size-3 text-[#7fa088]" />
                      EFICIENCIA AERÓBICA (RPE)
                    </div>
                    <p className="font-display text-sm font-semibold text-[#e6e7ee]">
                      {avgBikeRpe !== null
                        ? `RPE medio real: ${avgBikeRpe}/10`
                        : bikeZone.rpe
                          ? `Zona configurada: RPE ${bikeZone.rpe}`
                          : "—"}
                    </p>
                    <p className="text-[11px] text-[#8f96a3]">
                      Basado en tiempo, distancia, RPM y resistencia percibida
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-white/5 text-xs">
                <span className="font-mono text-[#8f96a3]">
                  • {bikeActs.length} sesiones registradas en historial
                </span>
                <Link
                  href="/zones"
                  className="font-medium text-[#c7b59d] hover:underline"
                >
                  Ver zonas de ciclismo →
                </Link>
              </div>
            </div>
          </article>
        )}

        {/* 2. CARRERA */}
        {(filter === "all" || filter === "run") && (
          <article className="grid overflow-hidden rounded-2xl border border-white/5 bg-[#13161d] lg:grid-cols-12">
            {/* Panel izquierdo */}
            <div className="lg:col-span-6 p-6 sm:p-8 flex flex-col justify-between space-y-5 order-2 lg:order-1">
              <div className="space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="font-display text-xl sm:text-2xl font-semibold text-[#e6e7ee]">
                      Carrera · Base Aeróbica Z2 &amp; Umbral
                    </h2>
                    <p className="mt-1 text-xs text-[#8f96a3]">
                      Adaptación térmica Cartagena (30°C / 82% HR)
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 rounded-md border border-white/10 bg-[#181c24] px-2.5 py-1 font-mono text-[10px] font-medium text-[#c7b59d] tabular-nums">
                    <span className="size-1.5 rounded-full bg-[#c7b59d]" />
                    {weekRunKm.toFixed(2)} km esta semana
                  </span>
                </div>

                {/* 3 KPIs */}
                <div className="grid grid-cols-3 gap-2.5">
                  <div className="rounded-xl border border-white/5 bg-[#181c24] p-3.5">
                    <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-[#8f96a3]">
                      DISTANCIA OBJ.
                    </p>
                    <p className="mt-1.5 font-display text-xl font-semibold text-[#e6e7ee] tabular-nums">
                      {runTargetDist}{" "}
                      <span className="text-xs font-normal text-[#8f96a3]">
                        km
                      </span>
                    </p>
                  </div>
                  <div className="rounded-xl border border-white/5 bg-[#181c24] p-3.5">
                    <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-[#8f96a3]">
                      RITMO PROMEDIO
                    </p>
                    <p className="mt-1.5 font-display text-xl font-semibold text-[#e6e7ee] tabular-nums">
                      {formatPace(avgRunPaceSec) ?? runZone.metric ?? "—"}{" "}
                      <span className="text-xs font-normal text-[#8f96a3]">
                        /km
                      </span>
                    </p>
                  </div>
                  <div className="rounded-xl border border-white/5 bg-[#181c24] p-3.5">
                    <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-[#8f96a3]">
                      FC MEDIA
                    </p>
                    <p className="mt-1.5 font-display text-xl font-semibold text-[#e6e7ee] tabular-nums">
                      {avgRunHr ?? runZone.hr ?? "—"}{" "}
                      <span className="text-xs font-normal text-[#8f96a3]">
                        bpm
                      </span>
                    </p>
                  </div>
                </div>

                {/* 2 Sub-tarjetas */}
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-xl border border-white/5 bg-[#181c24]/70 p-3.5 space-y-1">
                    <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-[#8f96a3]">
                      <Footprints className="size-3 text-[#7fa088]" />
                      CADENCIA DE ZANCADA
                    </div>
                    <p className="font-display text-sm font-semibold text-[#e6e7ee] tabular-nums">
                      {avgRunCadence !== null ? `${avgRunCadence} spm` : "—"}
                    </p>
                    <p className="text-[11px] text-[#8f96a3]">
                      {avgRunCadence !== null
                        ? "Promedio real registrado en carrera"
                        : "Sin cadencia registrada aún"}
                    </p>
                  </div>

                  <div className="rounded-xl border border-white/5 bg-[#181c24]/70 p-3.5 space-y-1">
                    <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-[#8f96a3]">
                      <Activity className="size-3 text-[#c7b59d]" />
                      ECONOMÍA DE CARRERA
                    </div>
                    <p className="font-display text-sm font-semibold text-[#e6e7ee]">
                      {runZone.rpe
                        ? `Zona configurada: RPE ${runZone.rpe}`
                        : "Transición T2 & Control de Impacto"}
                    </p>
                    <p className="text-[11px] text-[#8f96a3]">
                      Protección de tobillo y reactividad en asfalto
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-white/5 text-xs">
                <span className="font-mono text-[#8f96a3]">
                  • {runActs.length} sesiones registradas en historial
                </span>
                <Link
                  href="/wellness"
                  className="font-medium text-[#c7b59d] hover:underline"
                >
                  Revisar semáforo de tobillo →
                </Link>
              </div>
            </div>

            {/* Fotografía derecha */}
            <div className="relative min-h-[240px] lg:min-h-[340px] lg:col-span-6 overflow-hidden order-1 lg:order-2">
              <Image
                src="/images/disciplines/running-night.jpg"
                alt="Carrera nocturna 5150"
                fill
                sizes="(min-width: 1024px) 50vw, 100vw"
                className="object-cover object-center"
              />
              <div className="absolute inset-0 bg-gradient-to-l from-[#0c0e13]/30 via-transparent to-[#13161d]" />
              <div className="absolute inset-0 bg-gradient-to-t from-[#13161d] via-transparent to-transparent lg:hidden" />

              <span className="absolute top-4 right-4 inline-flex items-center gap-1.5 rounded-md border border-white/10 bg-[#090b0f]/80 backdrop-blur-md px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#e6e7ee]">
                <Footprints className="size-3 text-[#7fa088]" />
                SEGMENTO 03
              </span>
            </div>
          </article>
        )}

        {/* 3. NATACIÓN */}
        {(filter === "all" || filter === "swim") && (
          <article className="grid overflow-hidden rounded-2xl border border-white/5 bg-[#13161d] lg:grid-cols-12">
            {/* Fotografía izquierda */}
            <div className="relative min-h-[240px] lg:min-h-[340px] lg:col-span-6 overflow-hidden">
              <Image
                src="/images/disciplines/swimming-pool.jpg"
                alt="Natación en piscina olímpica"
                fill
                sizes="(min-width: 1024px) 50vw, 100vw"
                className="object-cover object-center"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-[#0c0e13]/30 via-transparent to-[#13161d]" />
              <div className="absolute inset-0 bg-gradient-to-t from-[#13161d] via-transparent to-transparent lg:hidden" />

              <span className="absolute top-4 left-4 inline-flex items-center gap-1.5 rounded-md border border-white/10 bg-[#090b0f]/80 backdrop-blur-md px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#e6e7ee]">
                <Waves className="size-3 text-[#8fa3c0]" />
                SEGMENTO 01
              </span>

              <span className="absolute bottom-4 left-4 inline-flex items-center gap-1.5 rounded-md border border-white/10 bg-[#090b0f]/85 backdrop-blur-md px-2.5 py-1 font-mono text-[10px] font-medium text-[#e6e7ee]">
                {swimActs.length > 0
                  ? `${swimActs.length} sesiones reg.`
                  : "Fase Previa Activa"}
              </span>
            </div>

            {/* Panel derecho */}
            <div className="lg:col-span-6 p-6 sm:p-8 flex flex-col justify-between space-y-5">
              <div className="space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="font-display text-xl sm:text-2xl font-semibold text-[#e6e7ee]">
                      Natación · Fase de Acondicionamiento Previo
                    </h2>
                    <p className="mt-1 text-xs text-[#8f96a3]">
                      Bahía de Bocagrande / Piscina Olímpica · Adaptación a
                      corrientes
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 rounded-md border border-white/10 bg-[#181c24] px-2.5 py-1 font-mono text-[10px] font-medium text-[#e6e7ee]">
                    <span className="size-1.5 rounded-full bg-[#c7b59d]" />
                    Pre-activación gimnasio
                  </span>
                </div>

                {/* 3 KPIs */}
                <div className="grid grid-cols-3 gap-2.5">
                  <div className="rounded-xl border border-white/5 bg-[#181c24] p-3.5">
                    <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-[#8f96a3]">
                      DISTANCIA OBJ.
                    </p>
                    <p className="mt-1.5 font-display text-xl font-semibold text-[#e6e7ee] tabular-nums">
                      {swimTargetDist}{" "}
                      <span className="text-xs font-normal text-[#8f96a3]">
                        km
                      </span>
                    </p>
                  </div>
                  <div className="rounded-xl border border-white/5 bg-[#181c24] p-3.5">
                    <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-[#8f96a3]">
                      RITMO /100M
                    </p>
                    <p className="mt-1.5 font-display text-xl font-semibold text-[#e6e7ee] tabular-nums">
                      {formatPace(avgSwimPaceSec) ?? swimZone.metric ?? "—"}{" "}
                      <span className="text-xs font-normal text-[#8f96a3]">
                        /100m
                      </span>
                    </p>
                  </div>
                  <div className="rounded-xl border border-white/5 bg-[#181c24] p-3.5">
                    <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-[#8f96a3]">
                      FREC. BRAZADA
                    </p>
                    <p className="mt-1.5 font-display text-xl font-semibold text-[#e6e7ee] tabular-nums">
                      {avgSwimCadence ?? "—"}{" "}
                      <span className="text-xs font-normal text-[#8f96a3]">
                        cpm
                      </span>
                    </p>
                  </div>
                </div>

                {/* Tarjeta interna de transferencia biomecánica & prehab escapular */}
                <div className="rounded-xl border border-white/5 bg-[#181c24]/70 p-4 space-y-1.5">
                  <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#c7b59d]">
                    TRANSFERENCIA BIOMECÁNICA &amp; PREHAB ESCAPULAR
                  </p>
                  <p className="text-xs leading-relaxed text-[#8f96a3]">
                    Transferencia de fuerza del bloque superior hacia la fase de
                    agarre y tracción subacuática. Enfoque en rotadores externos
                    y estabilidad del serrato anterior.
                  </p>
                </div>

                <div className="flex items-center justify-between rounded-xl border border-white/5 bg-[#181c24] px-4 py-3 text-xs">
                  <div className="flex items-center gap-2 text-[#e6e7ee]">
                    <Calendar className="size-4 text-[#c7b59d]" />
                    <span>Inicio bloque específico: Enero 2027</span>
                  </div>
                  <span className="font-mono text-[11px] text-[#7fa088]">
                    Bocagrande Open Water
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-white/5 text-xs">
                <span className="font-mono text-[#8f96a3]">
                  •{" "}
                  {swimZone.calibrationTest
                    ? `Calibración: ${swimZone.calibrationTest}`
                    : `${swimActs.length} sesiones registradas en historial`}
                </span>
                <Link
                  href="/zones"
                  className="font-medium text-[#c7b59d] hover:underline"
                >
                  Ver zonas de natación →
                </Link>
              </div>
            </div>
          </article>
        )}
      </div>

      {/* Módulo inferior: Planificación Macrociclo — Distribución de Volumen Semanal & Dinámica TSB */}
      <section className="rounded-2xl border border-white/5 bg-[#13161d] p-6 sm:p-8 space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-[#8f96a3]">
              PLANIFICACIÓN MACROCICLO
            </p>
            <h2 className="font-display text-xl sm:text-2xl font-semibold text-[#e6e7ee]">
              Distribución de Volumen Semanal &amp; Dinámica TSB
            </h2>
            <p className="text-xs text-[#8f96a3]">
              Relación de carga fisiológica, volumen de absorción aeróbica y
              frescura sistémica.
            </p>
          </div>

          <Link
            href="/zones"
            className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl bg-[#c7b59d] px-4 font-sans text-xs font-semibold text-[#0c0e13] transition-colors hover:bg-[#d6c6b0]"
          >
            <SlidersHorizontal className="size-3.5" />
            <span>Configurar Zonas de Potencia y Ritmo</span>
          </Link>
        </div>

        <div className="grid gap-5 lg:grid-cols-12">
          {/* Ratio de volumen aeróbico */}
          <div className="lg:col-span-7 rounded-xl border border-white/5 bg-[#181c24] p-5 flex flex-col justify-between space-y-5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#8f96a3]">
                RATIO DE VOLUMEN AERÓBICO
              </span>
              <span className="font-mono font-semibold text-[#e6e7ee] tabular-nums">
                {volumeDistribution.totalHoursLabel} registradas
              </span>
            </div>

            {/* Barra horizontal segmentada */}
            <div className="flex h-3.5 w-full overflow-hidden rounded-full bg-white/5 gap-0.5">
              <div
                className="h-full bg-[#c7b59d] transition-all duration-500"
                style={{ width: `${volumeDistribution.bikePct}%` }}
                title={`Ciclismo ${volumeDistribution.bikePct}%`}
              />
              <div
                className="h-full bg-[#7fa088] transition-all duration-500"
                style={{ width: `${volumeDistribution.runPct}%` }}
                title={`Carrera ${volumeDistribution.runPct}%`}
              />
              <div
                className="h-full bg-[#e6c7b2] transition-all duration-500"
                style={{ width: `${volumeDistribution.swimPct}%` }}
                title={`Natación / Prehab ${volumeDistribution.swimPct}%`}
              />
            </div>

            <div className="grid grid-cols-3 gap-3 pt-1">
              <div className="space-y-1">
                <div className="flex items-center gap-1.5 text-xs text-[#8f96a3]">
                  <span className="size-2 rounded-full bg-[#c7b59d]" />
                  <span>Ciclismo</span>
                </div>
                <p className="font-display text-xl font-semibold text-[#e6e7ee] tabular-nums">
                  {volumeDistribution.bikePct}%
                </p>
                <p className="font-mono text-[11px] text-[#8f96a3]">
                  {volumeDistribution.bikeHoursLabel} · Estática &amp; Ruta
                </p>
              </div>

              <div className="space-y-1">
                <div className="flex items-center gap-1.5 text-xs text-[#8f96a3]">
                  <span className="size-2 rounded-full bg-[#7fa088]" />
                  <span>Carrera</span>
                </div>
                <p className="font-display text-xl font-semibold text-[#e6e7ee] tabular-nums">
                  {volumeDistribution.runPct}%
                </p>
                <p className="font-mono text-[11px] text-[#8f96a3]">
                  {volumeDistribution.runHoursLabel} · Pista &amp; Asfalto
                </p>
              </div>

              <div className="space-y-1">
                <div className="flex items-center gap-1.5 text-xs text-[#8f96a3]">
                  <span className="size-2 rounded-full bg-[#e6c7b2]" />
                  <span>Natación / Prehab</span>
                </div>
                <p className="font-display text-xl font-semibold text-[#e6e7ee] tabular-nums">
                  {volumeDistribution.swimPct}%
                </p>
                <p className="font-mono text-[11px] text-[#8f96a3]">
                  {volumeDistribution.swimHoursLabel} · Agua &amp; Escápula
                </p>
              </div>
            </div>
          </div>

          {/* Tarjeta derecha: Training Stress Balance (TSB) */}
          <div className="lg:col-span-5 rounded-xl border border-white/5 bg-[#181c24] p-5 flex flex-col justify-between space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#8f96a3]">
                  TRAINING STRESS BALANCE (TSB)
                </p>
                <p className="mt-1 font-display text-2xl font-semibold text-[#e6e7ee] tabular-nums">
                  {tsbFormatted ?? "—"}{" "}
                  <span className="text-sm font-normal text-[#8f96a3]">pts</span>
                </p>
              </div>
              <span
                className={cn(
                  "rounded-md border px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.12em]",
                  hasTsb
                    ? "border-[#7fa088]/25 bg-[#7fa088]/10 text-[#7fa088]"
                    : "border-white/10 bg-[#13161d] text-[#8f96a3]"
                )}
              >
                {hasTsb ? "ASIMILACIÓN CONTROLADA" : "SIN CARGA REGISTRADA"}
              </span>
            </div>

            <div className="h-24 w-full">
              {tsbSeries.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={tsbSeries}>
                    <defs>
                      <linearGradient id="tsbMintGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#7fa088" stopOpacity={0.35} />
                        <stop offset="100%" stopColor="#7fa088" stopOpacity={0.0} />
                      </linearGradient>
                    </defs>
                    <XAxis
                      dataKey="label"
                      tick={{ fill: "#8f96a3", fontSize: 10 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#0c0e13",
                        borderColor: "rgba(255,255,255,0.08)",
                        borderRadius: "0.75rem",
                        fontSize: "12px",
                        color: "#e6e7ee",
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="tsb"
                      stroke="#7fa088"
                      strokeWidth={2}
                      fill="url(#tsbMintGrad)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex h-full items-center justify-center rounded-lg border border-dashed border-white/10 text-xs text-[#8f96a3]">
                  Registra actividades con RPE para calcular tu curva TSB.
                </div>
              )}
            </div>

            <p className="text-[11px] leading-relaxed text-[#8f96a3]">
              Capacidad neuromuscular preservada para sostener la progresión de
              volumen sin sobrecarga del tracto iliotibial ni tobillo.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
