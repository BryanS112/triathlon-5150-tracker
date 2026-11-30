"use client";

import { ImportActivity } from "@/components/endurance/ImportActivity";
import { SyncStravaButton } from "@/components/integrations/SyncStravaButton";
import {
  EnduranceEditorialShowcase,
  type TsbPoint,
} from "@/components/endurance/EnduranceEditorialShowcase";
import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Activity,
  Clock,
  Route,
  Gauge,
  Flame,
  Heart,
  Mountain,
  CalendarCheck,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Trash2,
  Check,
  X,
} from "lucide-react";
import { DISCIPLINE_CONFIG } from "@/lib/constants";
import { formatShortDateES } from "@/lib/date-utils";
import {
  formatDistanceKm,
  formatDurationWithSeconds,
  formatPaceFromSeconds,
  parseDecimalInput,
  parsePaceInput,
} from "@/lib/format-metrics";
import {
  deleteEnduranceActivity,
  logEnduranceActivity,
  type BrickSegmentInput,
  type EnduranceActivityWithSegments,
  type EnduranceDiscipline,
} from "@/app/(app)/endurance/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type {
  BikeType,
  PlannedSession,
  SwimEnvironment,
  TrainingPhase,
  TrainingZone,
} from "@/types/database";

const ENDURANCE_TABS: EnduranceDiscipline[] = ["run", "bike", "swim", "brick"];

const BIKE_TYPE_LABELS: Record<BikeType, string> = {
  mtb: "MTB",
  stationary: "Estática / Evolution Pro",
  road: "Ruta",
};

const SWIM_ENV_LABELS: Record<SwimEnvironment, string> = {
  pool: "Piscina",
  open_water: "Aguas Abiertas",
};

function formatPaceFromSec(secPerUnit: number | null, unit: string): string {
  if (!secPerUnit || secPerUnit <= 0) return "—";
  const mins = Math.floor(secPerUnit / 60);
  const secs = Math.round(secPerUnit % 60);
  return `${mins}:${String(secs).padStart(2, "0")} ${unit}`;
}

interface BrickBlockDraft {
  discipline: "run" | "bike" | "swim";
  durationMin: string;
  distanceInput: string; // km en run/bike, metros en swim
  bikeType: BikeType;
  swimEnv: SwimEnvironment;
}

interface EnduranceViewProps {
  initialHistory: EnduranceActivityWithSegments[];
  weeklyPlannedSessions: PlannedSession[];
  initialTodayISO: string;
  stravaConfigured?: boolean;
  stravaConnected?: boolean;
  activePhase?: TrainingPhase | null;
  trainingZones?: TrainingZone[];
  tsbValue?: number | null;
  tsbSeries?: TsbPoint[];
  weekRunKm?: number;
  volumeDistribution?: {
    totalHoursLabel: string;
    bikePct: number;
    bikeHoursLabel: string;
    runPct: number;
    runHoursLabel: string;
    swimPct: number;
    swimHoursLabel: string;
  };
}

export function EnduranceView({
  initialHistory,
  weeklyPlannedSessions,
  initialTodayISO,
  stravaConfigured = false,
  stravaConnected = false,
  activePhase = null,
  trainingZones = [],
  tsbValue = null,
  tsbSeries = [],
  weekRunKm = 0,
  volumeDistribution = {
    totalHoursLabel: "0h 00m",
    bikePct: 0,
    bikeHoursLabel: "0h 00m",
    runPct: 0,
    runHoursLabel: "0h 00m",
    swimPct: 0,
    swimHoursLabel: "0h 00m",
  },
}: EnduranceViewProps) {
  const router = useRouter();

  const [history, setHistory] =
    React.useState<EnduranceActivityWithSegments[]>(initialHistory);
  const [plannedOptions, setPlannedOptions] = React.useState<PlannedSession[]>(
    weeklyPlannedSessions
  );

  // Tab activa del formulario
  const [discipline, setDiscipline] =
    React.useState<EnduranceDiscipline>("run");

  // Campos comunes
  const [activityDate, setActivityDate] = React.useState(initialTodayISO);
  const [title, setTitle] = React.useState("");
  const [durationMin, setDurationMin] = React.useState("45");
  const [rpe, setRpe] = React.useState("6");
  const [plannedSessionId, setPlannedSessionId] = React.useState("");
  const [avgHr, setAvgHr] = React.useState("");
  const [maxHr, setMaxHr] = React.useState("");
  const [notes, setNotes] = React.useState("");

  // Campos específicos por disciplina
  const [durationSec, setDurationSec] = React.useState("");
  const [distanceKm, setDistanceKm] = React.useState("");
  const [runPaceInput, setRunPaceInput] = React.useState("");
  const [swimMeters, setSwimMeters] = React.useState("");
  const [elevationGainM, setElevationGainM] = React.useState("");
  const [avgCadence, setAvgCadence] = React.useState("");
  const [avgSpeedKmh, setAvgSpeedKmh] = React.useState("");
  const [caloriesKcal, setCaloriesKcal] = React.useState("");
  const [resistanceLevel, setResistanceLevel] = React.useState("");
  const [powerWatts, setPowerWatts] = React.useState("");
  const [bikeType, setBikeType] = React.useState<BikeType>("stationary");
  const [swimEnvironment, setSwimEnvironment] =
    React.useState<SwimEnvironment>("pool");

  // Bloques del Brick (Bloque 1 + Bloque 2)
  const [brickBlock1, setBrickBlock1] = React.useState<BrickBlockDraft>({
    discipline: "bike",
    durationMin: "45",
    distanceInput: "20",
    bikeType: "mtb",
    swimEnv: "pool",
  });
  const [brickBlock2, setBrickBlock2] = React.useState<BrickBlockDraft>({
    discipline: "run",
    durationMin: "20",
    distanceInput: "3.5",
    bikeType: "mtb",
    swimEnv: "pool",
  });

  // Estado UI
  const [isSaving, setIsSaving] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [successMessage, setSuccessMessage] = React.useState<string | null>(
    null
  );
  const [historyFilter, setHistoryFilter] = React.useState<
    EnduranceDiscipline | "all"
  >("all");
  const [confirmDeleteId, setConfirmDeleteId] = React.useState<string | null>(
    null
  );
  const [deletingId, setDeletingId] = React.useState<string | null>(null);

  // Cálculo automático de duración/distancia en modo Brick
  const brickComputedDuration = React.useMemo(() => {
    const d1 = Number.parseInt(brickBlock1.durationMin, 10) || 0;
    const d2 = Number.parseInt(brickBlock2.durationMin, 10) || 0;
    return d1 + d2;
  }, [brickBlock1.durationMin, brickBlock2.durationMin]);

  const brickComputedDistanceKm = React.useMemo(() => {
    const toKm = (b: BrickBlockDraft) => {
      const val = parseDecimalInput(b.distanceInput);
      if (val === null || val <= 0) return 0;
      return b.discipline === "swim" ? val / 1000 : val;
    };
    const total = toKm(brickBlock1) + toKm(brickBlock2);
    return Math.round(total * 100) / 100;
  }, [brickBlock1, brickBlock2]);

  const effectiveDurationMin =
    discipline === "brick"
      ? brickComputedDuration
      : Number.parseInt(durationMin, 10) || 0;

  const effectiveDurationSec =
    discipline !== "brick" && durationSec.trim() !== ""
      ? Math.min(59, Math.max(0, Number.parseInt(durationSec, 10) || 0))
      : 0;

  const effectiveTotalSeconds =
    effectiveDurationMin > 0
      ? effectiveDurationMin * 60 + effectiveDurationSec
      : 0;

  const effectiveDistanceKm = React.useMemo(() => {
    if (discipline === "brick") {
      return brickComputedDistanceKm > 0 ? brickComputedDistanceKm : null;
    }
    if (discipline === "swim") {
      const m = parseDecimalInput(swimMeters);
      return m !== null && m > 0 ? Math.round((m / 1000) * 100) / 100 : null;
    }
    const km = parseDecimalInput(distanceKm);
    return km !== null && km > 0 ? Math.round(km * 100) / 100 : null;
  }, [discipline, brickComputedDistanceKm, swimMeters, distanceKm]);

  // Vistas previas en vivo
  const parsedRpe = Number.parseInt(rpe, 10);
  const previewLoad =
    effectiveTotalSeconds > 0 &&
    !Number.isNaN(parsedRpe) &&
    parsedRpe >= 1 &&
    parsedRpe <= 10
      ? Math.round((effectiveTotalSeconds / 60) * parsedRpe)
      : null;

  const liveRunPace =
    discipline === "run" &&
    effectiveTotalSeconds > 0 &&
    effectiveDistanceKm &&
    effectiveDistanceKm > 0
      ? formatPaceFromSeconds(
          Math.round(effectiveTotalSeconds / effectiveDistanceKm),
          "/km"
        )
      : null;

  const liveBikeSpeed =
    discipline === "bike" &&
    effectiveTotalSeconds > 0 &&
    effectiveDistanceKm &&
    effectiveDistanceKm > 0
      ? `${(effectiveDistanceKm / (effectiveTotalSeconds / 3600)).toFixed(1)} km/h`
      : null;

  const liveSwimPace100m =
    discipline === "swim" &&
    effectiveTotalSeconds > 0 &&
    effectiveDistanceKm &&
    effectiveDistanceKm > 0
      ? formatPaceFromSeconds(
          Math.round(effectiveTotalSeconds / (effectiveDistanceKm * 10)),
          "/100m"
        )
      : null;

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    const defaultTitle =
      discipline === "brick"
        ? `Brick ${DISCIPLINE_CONFIG[brickBlock1.discipline].shortLabel} + ${
            DISCIPLINE_CONFIG[brickBlock2.discipline].shortLabel
          }`
        : `${DISCIPLINE_CONFIG[discipline].label} ${formatShortDateES(
            activityDate
          )}`;

    const finalTitle = title.trim() || defaultTitle;

    if (effectiveDurationMin <= 0 || effectiveDurationMin > 1440) {
      setErrorMessage("La duración total debe estar entre 1 y 1440 minutos.");
      return;
    }

    if (discipline !== "brick" && durationSec.trim() !== "") {
      const secVal = Number(durationSec.trim());
      if (!Number.isInteger(secVal) || secVal < 0 || secVal > 59) {
        setErrorMessage("Los segundos adicionales deben estar entre 00 y 59.");
        return;
      }
    }

    if (
      (discipline === "run" || discipline === "bike") &&
      distanceKm.trim() !== ""
    ) {
      const d = parseDecimalInput(distanceKm);
      if (d === null || d < 0 || d > 1000) {
        setErrorMessage("La distancia debe estar entre 0 y 1000 km.");
        return;
      }
    }

    let manualRunPaceSecKm: number | null = null;
    if (discipline === "run" && runPaceInput.trim() !== "") {
      const paceRes = parsePaceInput(runPaceInput);
      if (!paceRes.ok) {
        setErrorMessage(paceRes.error);
        return;
      }
      manualRunPaceSecKm = paceRes.value;
    }

    if (discipline === "swim" && swimMeters.trim() !== "") {
      const m = parseDecimalInput(swimMeters);
      if (m === null || m < 0 || m > 50000) {
        setErrorMessage("La distancia de natación debe estar entre 0 y 50,000 metros.");
        return;
      }
    }

    const rpeVal =
      rpe.trim() === "" ? null : Number.parseInt(rpe.trim(), 10);
    if (
      rpeVal !== null &&
      (Number.isNaN(rpeVal) || rpeVal < 1 || rpeVal > 10)
    ) {
      setErrorMessage("El RPE debe estar entre 1 y 10.");
      return;
    }

    if (avgHr.trim() !== "" && maxHr.trim() !== "") {
      const aHr = Number.parseInt(avgHr, 10);
      const mHr = Number.parseInt(maxHr, 10);
      if (!Number.isNaN(aHr) && !Number.isNaN(mHr) && aHr > mHr) {
        setErrorMessage("La FC promedio no puede superar la FC máxima.");
        return;
      }
    }

    let brickSegments: BrickSegmentInput[] | undefined;
    if (discipline === "brick") {
      const toSegment = (
        block: BrickBlockDraft,
        index: number
      ): BrickSegmentInput | null => {
        const dur = Number.parseInt(block.durationMin, 10);
        if (Number.isNaN(dur) || dur <= 0) return null;
        const rawDist = Number.parseFloat(block.distanceInput);
        const distKm =
          !Number.isNaN(rawDist) && rawDist > 0
            ? block.discipline === "swim"
              ? Math.round((rawDist / 1000) * 100) / 100
              : Math.round(rawDist * 100) / 100
            : null;
        return {
          discipline: block.discipline,
          title: `Bloque ${index}: ${DISCIPLINE_CONFIG[block.discipline].label}`,
          duration_min: dur,
          distance_km: distKm,
          bike_type: block.discipline === "bike" ? block.bikeType : null,
          swim_environment:
            block.discipline === "swim" ? block.swimEnv : null,
        };
      };

      const built = [
        toSegment(brickBlock1, 1),
        toSegment(brickBlock2, 2),
      ].filter((s): s is BrickSegmentInput => s !== null);

      if (built.length === 0) {
        setErrorMessage(
          "Ingresa al menos la duración de uno de los bloques del Brick."
        );
        return;
      }
      brickSegments = built;
    }

    setIsSaving(true);
    try {
      const parsedMinInt = Number.parseInt(durationMin, 10) || 0;
      const parsedSecInt =
        discipline !== "brick" && durationSec.trim() !== ""
          ? Math.min(59, Math.max(0, Number.parseInt(durationSec, 10) || 0))
          : null;
      const finalDurationMin =
        discipline === "brick" ? effectiveDurationMin : Math.max(1, parsedMinInt);

      const rawSpeed =
        discipline === "bike" ? parseDecimalInput(avgSpeedKmh) : null;
      const manualSpeed =
        rawSpeed !== null ? Math.round(rawSpeed * 100) / 100 : null;

      const parsedCalories =
        discipline === "bike" &&
        caloriesKcal.trim() !== "" &&
        !Number.isNaN(Number(caloriesKcal))
          ? Math.round(Number(caloriesKcal))
          : null;

      const parsedResistance =
        discipline === "bike" && resistanceLevel.trim() !== ""
          ? resistanceLevel.trim()
          : null;

      const mergedNotes = [
        notes.trim(),
        discipline === "bike" && powerWatts.trim() !== ""
          ? `[Potencia: ${Math.round(Number(powerWatts))} W]`
          : "",
      ]
        .filter(Boolean)
        .join("\n");

      const res = await logEnduranceActivity({
        activity_date: activityDate,
        discipline,
        title: finalTitle,
        duration_min: finalDurationMin,
        duration_sec: parsedSecInt,
        distance_km: effectiveDistanceKm,
        elevation_gain_m:
          elevationGainM.trim() !== ""
            ? Number.parseInt(elevationGainM, 10)
            : null,
        avg_pace_sec_km: manualRunPaceSecKm,
        avg_speed_kmh: manualSpeed,
        avg_cadence:
          avgCadence.trim() !== "" ? Number.parseInt(avgCadence, 10) : null,
        avg_hr: avgHr.trim() !== "" ? Number.parseInt(avgHr, 10) : null,
        max_hr: maxHr.trim() !== "" ? Number.parseInt(maxHr, 10) : null,
        calories_kcal: parsedCalories,
        resistance_level: parsedResistance,
        bike_type: discipline === "bike" ? bikeType : null,
        swim_environment: discipline === "swim" ? swimEnvironment : null,
        rpe: rpeVal,
        notes: mergedNotes || null,
        planned_session_id: plannedSessionId || null,
        brick_segments: brickSegments,
      });

      if (!res.ok) {
        setErrorMessage(res.error);
        setIsSaving(false);
        return;
      }

      setHistory((prev) => [res.data, ...prev]);
      if (plannedSessionId) {
        setPlannedOptions((prev) =>
          prev.filter((p) => p.id !== plannedSessionId)
        );
        setPlannedSessionId("");
      }
      setTitle("");
      setDurationSec("");
      setDistanceKm("");
      setSwimMeters("");
      setElevationGainM("");
      setAvgCadence("");
      setAvgSpeedKmh("");
      setCaloriesKcal("");
      setResistanceLevel("");
      setPowerWatts("");
      setAvgHr("");
      setMaxHr("");
      setNotes("");
      setSuccessMessage("Actividad de resistencia guardada correctamente.");
      router.refresh();
    } catch {
      setErrorMessage("Ocurrió un error inesperado al guardar la actividad.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    setErrorMessage(null);
    try {
      const res = await deleteEnduranceActivity(id);
      if (!res.ok) {
        setErrorMessage(res.error);
      } else {
        setHistory((prev) => prev.filter((item) => item.id !== id));
        router.refresh();
      }
    } finally {
      setDeletingId(null);
      setConfirmDeleteId(null);
    }
  };

  const filteredHistory = React.useMemo(() => {
    if (historyFilter === "all") return history;
    return history.filter((item) => item.discipline === historyFilter);
  }, [history, historyFilter]);

  return (
    <div className="space-y-8">
      <EnduranceEditorialShowcase
        activities={history}
        activePhase={activePhase}
        trainingZones={trainingZones}
        tsbValue={tsbValue}
        tsbSeries={tsbSeries}
        weekRunKm={weekRunKm}
        volumeDistribution={volumeDistribution}
        plannedBikeSession={
          plannedOptions.find((s) => s.discipline === "bike") ?? null
        }
        plannedRunSession={
          plannedOptions.find((s) => s.discipline === "run") ?? null
        }
        plannedSwimSession={
          plannedOptions.find((s) => s.discipline === "swim") ?? null
        }
        onSelectDiscipline={(d) => setDiscipline(d)}
      />

      {/* Encabezado de registro e integraciones */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-t border-white/5 pt-8 pb-2">
        <div className="flex items-center gap-3">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-primary/20 bg-primary/12 text-primary">
            <Activity className="size-5" />
          </div>
          <div>
            <h2 className="font-display text-lg sm:text-xl font-semibold tracking-tight text-foreground">
              Registro Manual, Importación FIT/GPX &amp; Historial
            </h2>
            <p className="text-xs sm:text-sm text-muted-foreground">
              Carrera, Ciclismo, Natación y Bricks · Cálculo automático de ritmo y carga
            </p>
          </div>
        </div>
        <SyncStravaButton
          configured={stravaConfigured}
          connected={stravaConnected}
        />
      </div>

      <ImportActivity />

      {/* Selector rápido por disciplina (Tabs) */}
      <div
        className="grid grid-cols-4 gap-2"
        role="tablist"
        aria-label="Seleccionar disciplina de resistencia"
      >
        {ENDURANCE_TABS.map((key) => {
          const cfg = DISCIPLINE_CONFIG[key];
          const Icon = cfg.icon;
          const isActive = discipline === key;

          return (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => {
                setDiscipline(key);
                setErrorMessage(null);
                setSuccessMessage(null);
              }}
              className={cn(
                "flex flex-col sm:flex-row items-center justify-center gap-1.5 rounded-xl border py-2.5 px-2 text-xs sm:text-sm font-semibold transition-colors cursor-pointer",
                isActive
                  ? "border-primary/30 bg-primary/15 text-primary"
                  : "border-border bg-card text-muted-foreground hover:bg-accent hover:text-foreground"
              )}
            >
              <Icon className="size-4 shrink-0" />
              <span>{cfg.shortLabel}</span>
            </button>
          );
        })}
      </div>

      {/* Alertas */}
      {errorMessage && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-burgundy/30 bg-burgundy/12 px-4 py-3 text-sm text-burgundy"
        >
          <AlertCircle className="size-4 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {successMessage && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-moss/30 bg-moss/12 px-4 py-3 text-sm text-moss"
        >
          <CheckCircle2 className="size-4 shrink-0" />
          <span>{successMessage}</span>
        </div>
      )}

      {/* Formulario adaptativo */}
      <form onSubmit={handleSubmit}>
        <Card className="p-4 sm:p-5 space-y-5">
          {/* Campos comunes principales */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="endurance-title">Título de la sesión</Label>
              <Input
                id="endurance-title"
                placeholder={
                  discipline === "run"
                    ? "Ej. Trote aeróbico Z2 controlado"
                    : discipline === "bike"
                    ? "Ej. Fondo MTB / Rodillo cadencia"
                    : discipline === "swim"
                    ? "Ej. Técnica + 1500m continuo"
                    : "Ej. Brick Bici 45m + Carrera 20m"
                }
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                disabled={isSaving}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="endurance-date">Fecha *</Label>
              <Input
                id="endurance-date"
                type="date"
                value={activityDate}
                onChange={(e) => setActivityDate(e.target.value)}
                required
                disabled={isSaving}
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              {discipline !== "brick" ? (
                <div className="space-y-1.5">
                  <Label htmlFor="endurance-duration">
                    {discipline === "bike"
                      ? "TIME · Min / Seg *"
                      : "Duración (min / seg) *"}
                  </Label>
                  <div className="flex items-center gap-1.5">
                    <Input
                      id="endurance-duration"
                      type="number"
                      min={1}
                      step={1}
                      value={durationMin}
                      onChange={(e) => setDurationMin(e.target.value)}
                      required
                      disabled={isSaving}
                    />
                    <Input
                      id="endurance-duration-sec"
                      type="number"
                      min={0}
                      max={59}
                      step={1}
                      aria-label="Segundos adicionales"
                      placeholder="00 s"
                      value={durationSec}
                      onChange={(e) => setDurationSec(e.target.value)}
                      disabled={isSaving}
                      className="w-16 shrink-0"
                    />
                  </div>
                </div>
              ) : (
                <div className="space-y-1.5">
                  <Label>Total (min)</Label>
                  <div className="flex h-10 items-center rounded-lg border border-border bg-muted/50 px-3 font-mono text-sm font-bold text-foreground">
                    {brickComputedDuration} min
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <Label htmlFor="endurance-rpe">RPE (1–10)</Label>
                <Input
                  id="endurance-rpe"
                  type="number"
                  min={1}
                  max={10}
                  step={1}
                  value={rpe}
                  onChange={(e) => setRpe(e.target.value)}
                  disabled={isSaving}
                />
              </div>
            </div>
          </div>

          {/* SECCIÓN ESPECÍFICA: CARRERA */}
          {discipline === "run" && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 rounded-xl border border-border bg-muted/30 p-3.5">
              <div className="space-y-1.5">
                <Label htmlFor="run-distance">Distancia (km)</Label>
                <Input
                  id="run-distance"
                  type="text"
                  inputMode="decimal"
                  placeholder="8.00"
                  value={distanceKm}
                  onChange={(e) => setDistanceKm(e.target.value)}
                  disabled={isSaving}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="run-pace">Ritmo (mm:ss /km)</Label>
                <Input
                  id="run-pace"
                  type="text"
                  inputMode="text"
                  placeholder={liveRunPace ? `${liveRunPace} (auto)` : "5:25"}
                  value={runPaceInput}
                  onChange={(e) => setRunPaceInput(e.target.value)}
                  disabled={isSaving}
                  className="font-mono tabular-nums"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="run-elevation">Desnivel + (m)</Label>
                <Input
                  id="run-elevation"
                  type="number"
                  min={0}
                  step={1}
                  placeholder="85"
                  value={elevationGainM}
                  onChange={(e) => setElevationGainM(e.target.value)}
                  disabled={isSaving}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="run-cadence">Cadencia media (ppm)</Label>
                <Input
                  id="run-cadence"
                  type="number"
                  min={0}
                  step={1}
                  placeholder="172"
                  value={avgCadence}
                  onChange={(e) => setAvgCadence(e.target.value)}
                  disabled={isSaving}
                />
              </div>
            </div>
          )}

          {/* SECCIÓN ESPECÍFICA: CICLISMO (Evolution Pro / Ruta / MTB) */}
          {discipline === "bike" && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 rounded-xl border border-border bg-muted/30 p-3.5">
              <div className="space-y-1.5">
                <Label htmlFor="bike-type">Tipo de bicicleta</Label>
                <select
                  id="bike-type"
                  value={bikeType}
                  onChange={(e) => setBikeType(e.target.value as BikeType)}
                  disabled={isSaving}
                  className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <option value="stationary">Estática / Evolution Pro</option>
                  <option value="road">Ruta</option>
                  <option value="mtb">MTB</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="bike-distance">DIST · Distancia (km)</Label>
                <Input
                  id="bike-distance"
                  type="text"
                  inputMode="decimal"
                  placeholder="22.50"
                  value={distanceKm}
                  onChange={(e) => setDistanceKm(e.target.value)}
                  disabled={isSaving}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="bike-cadence">RPM · Cadencia media</Label>
                <Input
                  id="bike-cadence"
                  type="number"
                  min={0}
                  step={1}
                  placeholder="88"
                  value={avgCadence}
                  onChange={(e) => setAvgCadence(e.target.value)}
                  disabled={isSaving}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="bike-speed">SPEED · Vel. media (km/h)</Label>
                <Input
                  id="bike-speed"
                  type="number"
                  inputMode="decimal"
                  min={0}
                  max={90}
                  step={0.1}
                  placeholder={liveBikeSpeed ? `${liveBikeSpeed} (auto)` : "30.0"}
                  value={avgSpeedKmh}
                  onChange={(e) => setAvgSpeedKmh(e.target.value)}
                  disabled={isSaving}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="bike-calories">CAL · Calorías (kcal)</Label>
                <Input
                  id="bike-calories"
                  type="number"
                  min={0}
                  step={1}
                  placeholder="420"
                  value={caloriesKcal}
                  onChange={(e) => setCaloriesKcal(e.target.value)}
                  disabled={isSaving}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="bike-resistance">
                  Nivel de resistencia percibida
                </Label>
                <Input
                  id="bike-resistance"
                  type="text"
                  placeholder="Ej. Nivel 6 · Moderada"
                  value={resistanceLevel}
                  onChange={(e) => setResistanceLevel(e.target.value)}
                  disabled={isSaving}
                />
              </div>
            </div>
          )}

          {/* SECCIÓN ESPECÍFICA: NATACIÓN */}
          {discipline === "swim" && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl border border-border bg-muted/30 p-3.5">
              <div className="space-y-1.5">
                <Label htmlFor="swim-env">Entorno</Label>
                <select
                  id="swim-env"
                  value={swimEnvironment}
                  onChange={(e) =>
                    setSwimEnvironment(e.target.value as SwimEnvironment)
                  }
                  disabled={isSaving}
                  className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <option value="pool">Piscina</option>
                  <option value="open_water">Aguas Abiertas</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="swim-meters">Distancia (metros)</Label>
                <Input
                  id="swim-meters"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  step={25}
                  placeholder="1500"
                  value={swimMeters}
                  onChange={(e) => setSwimMeters(e.target.value)}
                  disabled={isSaving}
                />
              </div>
            </div>
          )}

          {/* SECCIÓN ESPECÍFICA: BRICK (2 bloques encadenados) */}
          {discipline === "brick" && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {[
                {
                  idx: 1,
                  state: brickBlock1,
                  setter: setBrickBlock1,
                },
                {
                  idx: 2,
                  state: brickBlock2,
                  setter: setBrickBlock2,
                },
              ].map(({ idx, state, setter }) => (
                <div
                  key={idx}
                  className="rounded-xl border border-border bg-muted/30 p-3.5 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-primary">
                      Bloque {idx}
                    </span>
                    <select
                      value={state.discipline}
                      onChange={(e) =>
                        setter((prev) => ({
                          ...prev,
                          discipline: e.target.value as "run" | "bike" | "swim",
                        }))
                      }
                      disabled={isSaving}
                      className="h-8 rounded-md border border-input bg-background px-2 text-xs font-medium text-foreground"
                    >
                      <option value="bike">Ciclismo</option>
                      <option value="run">Carrera</option>
                      <option value="swim">Natación</option>
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="space-y-1">
                      <Label className="text-xs">Duración (min)</Label>
                      <Input
                        type="number"
                        min={1}
                        step={1}
                        value={state.durationMin}
                        onChange={(e) =>
                          setter((prev) => ({
                            ...prev,
                            durationMin: e.target.value,
                          }))
                        }
                        disabled={isSaving}
                        className="h-9"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">
                        {state.discipline === "swim"
                          ? "Distancia (m)"
                          : "Distancia (km)"}
                      </Label>
                      <Input
                        type="number"
                        inputMode="decimal"
                        min={0}
                        step={state.discipline === "swim" ? 25 : 0.1}
                        value={state.distanceInput}
                        onChange={(e) =>
                          setter((prev) => ({
                            ...prev,
                            distanceInput: e.target.value,
                          }))
                        }
                        disabled={isSaving}
                        className="h-9"
                      />
                    </div>
                  </div>

                  {state.discipline === "bike" && (
                    <div className="space-y-1">
                      <Label className="text-xs">Tipo de bici</Label>
                      <select
                        value={state.bikeType}
                        onChange={(e) =>
                          setter((prev) => ({
                            ...prev,
                            bikeType: e.target.value as BikeType,
                          }))
                        }
                        disabled={isSaving}
                        className="flex h-9 w-full rounded-lg border border-input bg-background px-2.5 text-xs text-foreground"
                      >
                        <option value="mtb">MTB</option>
                        <option value="stationary">Estática / Rodillo</option>
                        <option value="road">Ruta</option>
                      </select>
                    </div>
                  )}

                  {state.discipline === "swim" && (
                    <div className="space-y-1">
                      <Label className="text-xs">Entorno</Label>
                      <select
                        value={state.swimEnv}
                        onChange={(e) =>
                          setter((prev) => ({
                            ...prev,
                            swimEnv: e.target.value as SwimEnvironment,
                          }))
                        }
                        disabled={isSaving}
                        className="flex h-9 w-full rounded-lg border border-input bg-background px-2.5 text-xs text-foreground"
                      >
                        <option value="pool">Piscina</option>
                        <option value="open_water">Aguas Abiertas</option>
                      </select>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Panel de métricas calculadas en vivo */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            <div className="rounded-lg border border-border bg-muted/40 px-3 py-2.5">
              <span className="text-[11px] font-medium text-muted-foreground flex items-center gap-1">
                <Flame className="size-3.5 text-primary" />
                Carga de sesión
              </span>
              <p className="mt-0.5 font-mono text-base font-bold text-foreground tabular-nums">
                {previewLoad !== null ? `${previewLoad} UA` : "—"}
              </p>
            </div>

            {discipline === "run" && (
              <div className="rounded-lg border border-border bg-muted/40 px-3 py-2.5">
                <span className="text-[11px] font-medium text-muted-foreground flex items-center gap-1">
                  <Gauge className="size-3.5 text-moss" />
                  Ritmo estimado
                </span>
                <p className="mt-0.5 font-mono text-base font-bold text-foreground tabular-nums">
                  {liveRunPace ?? "—"}
                </p>
              </div>
            )}

            {discipline === "bike" && (
              <div className="rounded-lg border border-border bg-muted/40 px-3 py-2.5">
                <span className="text-[11px] font-medium text-muted-foreground flex items-center gap-1">
                  <Gauge className="size-3.5 text-umber" />
                  Velocidad media
                </span>
                <p className="mt-0.5 font-mono text-base font-bold text-foreground tabular-nums">
                  {liveBikeSpeed ?? "—"}
                </p>
              </div>
            )}

            {discipline === "swim" && (
              <div className="rounded-lg border border-border bg-muted/40 px-3 py-2.5">
                <span className="text-[11px] font-medium text-muted-foreground flex items-center gap-1">
                  <Gauge className="size-3.5 text-slate-tone" />
                  Ritmo /100m
                </span>
                <p className="mt-0.5 font-mono text-base font-bold text-foreground tabular-nums">
                  {liveSwimPace100m ?? "—"}
                </p>
              </div>
            )}

            {discipline === "brick" && (
              <div className="rounded-lg border border-border bg-muted/40 px-3 py-2.5">
                <span className="text-[11px] font-medium text-muted-foreground flex items-center gap-1">
                  <Route className="size-3.5 text-umber" />
                  Distancia combinada
                </span>
                <p className="mt-0.5 font-mono text-base font-bold text-foreground tabular-nums">
                  {brickComputedDistanceKm > 0
                    ? `${brickComputedDistanceKm} km`
                    : "—"}
                </p>
              </div>
            )}
          </div>

          {/* Frecuencia cardíaca / métricas exteriores opcionales y vinculación con calendario */}
          {discipline === "bike" ? (
            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label
                  htmlFor="endurance-planned"
                  className="inline-flex items-center gap-1.5"
                >
                  <CalendarCheck className="size-3.5 text-muted-foreground" />
                  <span>Vincular sesión planificada</span>
                </Label>
                <select
                  id="endurance-planned"
                  value={plannedSessionId}
                  onChange={(e) => setPlannedSessionId(e.target.value)}
                  disabled={isSaving}
                  className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <option value="">Sin vincular al calendario</option>
                  {plannedOptions.map((ps) => (
                    <option key={ps.id} value={ps.id}>
                      {formatShortDateES(ps.scheduled_date)} — {ps.title}
                    </option>
                  ))}
                </select>
              </div>

              <details className="rounded-xl border border-border bg-muted/20 px-3.5 py-2.5 text-xs">
                <summary className="cursor-pointer select-none font-medium text-muted-foreground hover:text-foreground">
                  Métricas opcionales exteriores / Strava (FC, Desnivel +, Potencia W)
                </summary>
                <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="endurance-avghr">FC media (ppm)</Label>
                    <Input
                      id="endurance-avghr"
                      type="number"
                      min={30}
                      max={230}
                      step={1}
                      placeholder="Opcional"
                      value={avgHr}
                      onChange={(e) => setAvgHr(e.target.value)}
                      disabled={isSaving}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="endurance-maxhr">FC máxima (ppm)</Label>
                    <Input
                      id="endurance-maxhr"
                      type="number"
                      min={30}
                      max={240}
                      step={1}
                      placeholder="Opcional"
                      value={maxHr}
                      onChange={(e) => setMaxHr(e.target.value)}
                      disabled={isSaving}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="bike-elevation">Desnivel + (m)</Label>
                    <Input
                      id="bike-elevation"
                      type="number"
                      min={0}
                      step={1}
                      placeholder="Opcional"
                      value={elevationGainM}
                      onChange={(e) => setElevationGainM(e.target.value)}
                      disabled={isSaving}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="bike-power">Potencia media (W)</Label>
                    <Input
                      id="bike-power"
                      type="number"
                      min={1}
                      max={1500}
                      step={1}
                      placeholder="Opcional"
                      value={powerWatts}
                      onChange={(e) => setPowerWatts(e.target.value)}
                      disabled={isSaving}
                    />
                  </div>
                </div>
              </details>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="endurance-avghr">FC media (ppm)</Label>
                <Input
                  id="endurance-avghr"
                  type="number"
                  min={30}
                  max={230}
                  step={1}
                  placeholder="148"
                  value={avgHr}
                  onChange={(e) => setAvgHr(e.target.value)}
                  disabled={isSaving}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="endurance-maxhr">FC máxima (ppm)</Label>
                <Input
                  id="endurance-maxhr"
                  type="number"
                  min={30}
                  max={240}
                  step={1}
                  placeholder="172"
                  value={maxHr}
                  onChange={(e) => setMaxHr(e.target.value)}
                  disabled={isSaving}
                />
              </div>

              <div className="space-y-1.5">
                <Label
                  htmlFor="endurance-planned"
                  className="inline-flex items-center gap-1.5"
                >
                  <CalendarCheck className="size-3.5 text-muted-foreground" />
                  <span>Vincular sesión planificada</span>
                </Label>
                <select
                  id="endurance-planned"
                  value={plannedSessionId}
                  onChange={(e) => setPlannedSessionId(e.target.value)}
                  disabled={isSaving}
                  className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <option value="">Sin vincular al calendario</option>
                  {plannedOptions.map((ps) => (
                    <option key={ps.id} value={ps.id}>
                      {formatShortDateES(ps.scheduled_date)} — {ps.title}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {/* Notas */}
          <div className="space-y-1.5">
            <Label htmlFor="endurance-notes">Notas técnicas (opcional)</Label>
            <Textarea
              id="endurance-notes"
              placeholder="Sensaciones en tobillos, clima/humedad, hidratación, parciales clave..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              disabled={isSaving}
            />
          </div>

          <Button
            type="submit"
            size="lg"
            className="w-full font-semibold"
            disabled={isSaving}
          >
            {isSaving ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                <span>Guardando actividad...</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="size-4" />
                <span>
                  Guardar {DISCIPLINE_CONFIG[discipline].label.toLowerCase()}
                </span>
              </>
            )}
          </Button>
        </Card>
      </form>

      {/* Historial reciente de Resistencia */}
      <section className="space-y-3 pt-2">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-base font-bold tracking-tight text-foreground">
            Historial reciente de Resistencia
          </h2>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {(["all", ...ENDURANCE_TABS] as const).map((filterKey) => {
              const isActive = historyFilter === filterKey;
              return (
                <button
                  key={filterKey}
                  type="button"
                  onClick={() => setHistoryFilter(filterKey)}
                  className={cn(
                    "shrink-0 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer",
                    isActive
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-card text-muted-foreground hover:text-foreground"
                  )}
                >
                  {filterKey === "all"
                    ? "Todas"
                    : DISCIPLINE_CONFIG[filterKey].shortLabel}
                </button>
              );
            })}
          </div>
        </div>

        {filteredHistory.length === 0 ? (
          <Card className="p-6 text-center text-sm text-muted-foreground">
            No hay actividades registradas para este filtro todavía.
          </Card>
        ) : (
          <div className="space-y-2.5">
            {filteredHistory.map((act) => {
              const cfg = DISCIPLINE_CONFIG[act.discipline];
              const Icon = cfg.icon;
              const swimPace100 =
                act.discipline === "swim" && act.avg_pace_sec_km
                  ? formatPaceFromSec(
                      Math.round(act.avg_pace_sec_km / 10),
                      "/100m"
                    )
                  : null;
              const runPace =
                act.discipline === "run" && act.avg_pace_sec_km
                  ? formatPaceFromSec(act.avg_pace_sec_km, "/km")
                  : null;

              return (
                <Card key={act.id} className="p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge
                          variant="outline"
                          className={cn("gap-1 text-[11px]", cfg.badgeClass)}
                        >
                          <Icon className="size-3" />
                          <span>{cfg.shortLabel}</span>
                        </Badge>
                        {act.bike_type && (
                          <Badge variant="secondary" className="text-[11px]">
                            {BIKE_TYPE_LABELS[act.bike_type]}
                          </Badge>
                        )}
                        {act.swim_environment && (
                          <Badge variant="secondary" className="text-[11px]">
                            {SWIM_ENV_LABELS[act.swim_environment]}
                          </Badge>
                        )}
                        <span className="text-xs text-muted-foreground">
                          {formatShortDateES(act.activity_date)}
                        </span>
                      </div>
                      <h3 className="text-sm font-bold text-foreground">
                        {act.title}
                      </h3>
                    </div>

                    {/* Botón eliminar */}
                    {confirmDeleteId === act.id ? (
                      <div className="flex items-center gap-1 rounded-md bg-destructive/10 px-2 py-1">
                        <span className="text-xs font-medium text-destructive">
                          ¿Eliminar?
                        </span>
                        <Button
                          type="button"
                          size="icon"
                          variant="destructive"
                          className="size-6"
                          disabled={deletingId === act.id}
                          onClick={() => handleDelete(act.id)}
                          aria-label="Confirmar borrado"
                        >
                          {deletingId === act.id ? (
                            <Loader2 className="size-3 animate-spin" />
                          ) : (
                            <Check className="size-3" />
                          )}
                        </Button>
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          className="size-6"
                          onClick={() => setConfirmDeleteId(null)}
                          aria-label="Cancelar borrado"
                        >
                          <X className="size-3" />
                        </Button>
                      </div>
                    ) : (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="size-8 text-muted-foreground hover:text-destructive hover:bg-destructive/10 shrink-0"
                        onClick={() => setConfirmDeleteId(act.id)}
                        aria-label="Eliminar actividad"
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    )}
                  </div>

                  {/* Métricas */}
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted-foreground tabular-nums">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="size-3.5" />
                      <strong className="text-foreground">
                        {formatDurationWithSeconds(act.duration_min, act.duration_sec)}
                      </strong>
                    </span>

                    {act.distance_km !== null && (
                      <span className="inline-flex items-center gap-1">
                        <Route className="size-3.5" />
                        <strong className="text-foreground">
                          {act.discipline === "swim"
                            ? `${Math.round(Number(act.distance_km) * 1000)} m`
                            : formatDistanceKm(Number(act.distance_km))}
                        </strong>
                      </span>
                    )}

                    {runPace && (
                      <span className="inline-flex items-center gap-1 font-mono text-foreground font-semibold">
                        {runPace}
                      </span>
                    )}

                    {swimPace100 && (
                      <span className="inline-flex items-center gap-1 font-mono text-foreground font-semibold">
                        {swimPace100}
                      </span>
                    )}

                    {act.avg_speed_kmh !== null && (
                      <span className="inline-flex items-center gap-1 font-mono text-foreground font-semibold">
                        {Number(act.avg_speed_kmh).toFixed(1)} km/h
                      </span>
                    )}

                    {act.avg_cadence !== null && (
                      <span className="inline-flex items-center gap-1">
                        <Gauge className="size-3.5" />
                        <strong className="text-foreground">
                          {act.avg_cadence}
                        </strong>{" "}
                        {act.discipline === "bike"
                          ? "rpm"
                          : act.discipline === "swim"
                            ? "cpm"
                            : "spm"}
                      </span>
                    )}

                    {act.calories_kcal != null && act.calories_kcal > 0 && (
                      <span>
                        CAL{" "}
                        <strong className="text-foreground">
                          {act.calories_kcal} kcal
                        </strong>
                      </span>
                    )}

                    {act.resistance_level && (
                      <span>
                        Resistencia:{" "}
                        <strong className="text-foreground">
                          {act.resistance_level}
                        </strong>
                      </span>
                    )}

                    {act.elevation_gain_m !== null && (
                      <span className="inline-flex items-center gap-1">
                        <Mountain className="size-3.5" />+{act.elevation_gain_m}m
                      </span>
                    )}

                    {act.avg_hr !== null && (
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <Heart className="size-3.5 text-burgundy" />
                        {act.avg_hr}
                        {act.max_hr ? ` / ${act.max_hr}` : ""} ppm
                      </span>
                    )}

                    {act.rpe !== null && (
                      <span>
                        RPE <strong className="text-foreground">{act.rpe}/10</strong>
                      </span>
                    )}

                    {act.session_load !== null && act.session_load > 0 && (
                      <span className="inline-flex items-center gap-1">
                        <Flame className="size-3.5 text-primary" />
                        <strong className="text-foreground">
                          {act.session_load}
                        </strong>{" "}
                        UA
                      </span>
                    )}
                  </div>

                  {/* Segmentos de Brick */}
                  {act.segments.length > 0 && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      {act.segments.map((seg) => {
                        const segCfg = DISCIPLINE_CONFIG[seg.discipline];
                        const SegIcon = segCfg.icon;
                        return (
                          <div
                            key={seg.id}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-muted/50 px-2.5 py-1 text-xs"
                          >
                            <SegIcon className="size-3.5 text-muted-foreground" />
                            <span className="font-medium text-foreground">
                              {segCfg.shortLabel}
                            </span>
                            <span className="text-muted-foreground">
                              {seg.duration_min}m
                              {seg.distance_km
                                ? ` · ${
                                    seg.discipline === "swim"
                                      ? `${Math.round(
                                          Number(seg.distance_km) * 1000
                                        )}m`
                                      : `${Number(seg.distance_km)}km`
                                  }`
                                : ""}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {act.notes && (
                    <p className="text-xs text-muted-foreground leading-relaxed pt-1 border-t border-border/60">
                      {act.notes}
                    </p>
                  )}
                </Card>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
