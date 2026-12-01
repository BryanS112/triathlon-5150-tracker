"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Loader2, X } from "lucide-react";
import { DISCIPLINE_CONFIG } from "@/lib/constants";
import {
  logEnduranceActivity,
  type EnduranceDiscipline,
} from "@/app/(app)/endurance/actions";
import { updateSessionStatus } from "@/app/(app)/calendar/actions";
import { RestTimer } from "@/components/gym/RestTimer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { cn } from "@/lib/utils";
import {
  formatPaceFromSeconds,
  parseDecimalInput,
  parsePaceInput,
} from "@/lib/format-metrics";
import type {
  BikeType,
  CompletedActivity,
  PlannedSession,
  SwimEnvironment,
} from "@/types/database";

export interface CompleteWorkoutModalProps {
  /**
   * IMPORTANTE: Montar condicionalmente desde el padre con `key={session.id}`.
   * Nunca poner un `return null` antes de los hooks `useState`.
   */
  session: PlannedSession;
  onClose: () => void;
  onCompleted?: (activity?: CompletedActivity) => void;
}

const RPE_DESCRIPTIONS: Record<number, string> = {
  1: "Esfuerzo mínimo",
  2: "Muy suave · Recuperación activa",
  3: "Suave · Aeróbico ligero (Z1/Z2)",
  4: "Moderado · Aeróbico cómodo (Z2)",
  5: "Algo exigente · Ritmo sostenido",
  6: "Exigente · Tempo controlado (Z3)",
  7: "Duro · Umbral aeróbico/anaeróbico",
  8: "Muy duro · Umbral alto (Z4)",
  9: "Casi máximo · VO2máx (Z5)",
  10: "Esfuerzo máximo absoluto",
};

const BIKE_TYPE_OPTIONS: Array<{ value: BikeType; label: string }> = [
  { value: "stationary", label: "Estática / Evolution Pro" },
  { value: "road", label: "Ruta" },
  { value: "mtb", label: "MTB" },
];

const SWIM_ENV_OPTIONS: Array<{ value: SwimEnvironment; label: string }> = [
  { value: "pool", label: "Piscina" },
  { value: "open_water", label: "Aguas abiertas" },
];

export function CompleteWorkoutModal({
  session,
  onClose,
  onCompleted,
}: CompleteWorkoutModalProps) {
  const router = useRouter();
  const isSwim = session.discipline === "swim";
  const isGym = session.discipline === "gym";
  const isActiveSession =
    session.discipline === "run" ||
    session.discipline === "bike" ||
    session.discipline === "swim" ||
    session.discipline === "brick" ||
    session.discipline === "gym";

  // Inicialización únicamente desde valores reales de la sesión planificada (sin números inventados)
  const initialDistanceInput =
    !isGym && session.target_distance_km != null
      ? isSwim
        ? String(Math.round(Number(session.target_distance_km) * 1000))
        : String(Number(session.target_distance_km))
      : "";

  const isBike = session.discipline === "bike";
  const isRun = session.discipline === "run";

  const [durationMin, setDurationMin] = React.useState<string>(
    session.target_duration_min != null
      ? String(session.target_duration_min)
      : ""
  );
  const [durationSec, setDurationSec] = React.useState<string>("");
  const [distanceInput, setDistanceInput] =
    React.useState<string>(initialDistanceInput);
  const [paceInput, setPaceInput] = React.useState<string>("");
  const [rpe, setRpe] = React.useState<number>(
    session.target_rpe != null
      ? Math.min(10, Math.max(1, Math.round(session.target_rpe)))
      : 6
  );
  const [avgHr, setAvgHr] = React.useState<string>("");
  const [avgCadence, setAvgCadence] = React.useState<string>("");
  const [avgSpeedKmh, setAvgSpeedKmh] = React.useState<string>("");
  const [caloriesKcal, setCaloriesKcal] = React.useState<string>("");
  const [resistanceLevel, setResistanceLevel] = React.useState<string>("");
  const [powerWatts, setPowerWatts] = React.useState<string>("");
  const [bikeType, setBikeType] = React.useState<BikeType | "">(
    isBike ? "stationary" : ""
  );
  const [swimEnv, setSwimEnv] = React.useState<SwimEnvironment | "">("");
  const [notes, setNotes] = React.useState<string>(session.notes ?? "");
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const cfg = DISCIPLINE_CONFIG[session.discipline];
  const Icon = cfg.icon;

  const parsedMin = Math.round(Number(durationMin));
  const parsedSec =
    durationSec.trim() !== ""
      ? Math.min(59, Math.max(0, Math.round(Number(durationSec))))
      : 0;
  const totalMinutesFloat =
    (Number.isFinite(parsedMin) ? parsedMin : 0) + parsedSec / 60;
  const parsedDuration =
    Number.isInteger(parsedMin) && parsedMin > 0 ? parsedMin : 0;

  const totalSeconds =
    (Number.isInteger(parsedDuration) && parsedDuration > 0
      ? parsedDuration * 60
      : 0) + parsedSec;

  const autoBikeSpeed = React.useMemo(() => {
    if (!isBike) return null;
    const dist = parseDecimalInput(distanceInput);
    if (dist === null || dist <= 0 || totalMinutesFloat <= 0) {
      return null;
    }
    return (dist / (totalMinutesFloat / 60)).toFixed(1);
  }, [isBike, distanceInput, totalMinutesFloat]);

  const autoRunPace = React.useMemo(() => {
    if (!isRun) return null;
    const dist = parseDecimalInput(distanceInput);
    if (dist === null || dist <= 0 || totalSeconds <= 0) {
      return null;
    }
    return formatPaceFromSeconds(Math.round(totalSeconds / dist), "/km");
  }, [isRun, distanceInput, totalSeconds]);

  const estimatedSrpe =
    Number.isInteger(parsedDuration) && parsedDuration > 0
      ? Math.round(totalMinutesFloat * rpe)
      : null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);

    try {
      if (!isActiveSession) {
        // Para descanso programado se marca la sesión planificada como completada
        const res = await updateSessionStatus(session.id, "completed");
        if (!res.ok) {
          setError(res.error);
          return;
        }
        onCompleted?.();
        router.refresh();
        onClose();
        return;
      }

      if (!Number.isInteger(parsedDuration) || parsedDuration <= 0) {
        setError("Ingresa una duración válida en minutos.");
        return;
      }

      if (durationSec.trim() !== "") {
        const rawSec = Number(durationSec);
        if (!Number.isInteger(rawSec) || rawSec < 0 || rawSec > 59) {
          setError("Los segundos deben estar entre 00 y 59.");
          return;
        }
      }

      let distanceKm: number | null = null;
      if (!isGym && distanceInput.trim() !== "") {
        const rawDist = parseDecimalInput(distanceInput);
        if (rawDist === null || rawDist < 0) {
          setError("La distancia ingresada no es válida.");
          return;
        }
        // Si es natación el input está en metros → convertimos a km antes de guardar
        distanceKm = isSwim
          ? Math.round((rawDist / 1000) * 100) / 100
          : Math.round(rawDist * 100) / 100;
      }

      let manualPaceSecKm: number | null = null;
      if (isRun && paceInput.trim() !== "") {
        const paceRes = parsePaceInput(paceInput);
        if (!paceRes.ok) {
          setError(paceRes.error);
          return;
        }
        manualPaceSecKm = paceRes.value;
      }

      const parsedHr =
        avgHr.trim() !== "" ? Math.round(Number(avgHr)) : null;
      const parsedCadence =
        !isGym && avgCadence.trim() !== ""
          ? Math.round(Number(avgCadence))
          : null;
      const rawSpeed = isBike ? parseDecimalInput(avgSpeedKmh) : null;
      const parsedSpeed =
        rawSpeed !== null ? Math.round(rawSpeed * 100) / 100 : null;
      const parsedDurationSec =
        durationSec.trim() !== "" ? parsedSec : null;
      const parsedCalories =
        isBike &&
        caloriesKcal.trim() !== "" &&
        !Number.isNaN(Number(caloriesKcal))
          ? Math.round(Number(caloriesKcal))
          : null;
      const parsedResistance =
        isBike && resistanceLevel.trim() !== ""
          ? resistanceLevel.trim()
          : null;

      const mergedNotes = [
        notes.trim(),
        isBike && powerWatts.trim() !== ""
          ? `[Potencia: ${Math.round(Number(powerWatts))} W]`
          : "",
      ]
        .filter(Boolean)
        .join("\n");

      // logEnduranceActivity inserta en completed_activities SIN enviar session_load
      // y actualiza planned_sessions.status = 'completed'.
      const res = await logEnduranceActivity({
        activity_date: session.scheduled_date,
        discipline: session.discipline as EnduranceDiscipline,
        title: session.title,
        duration_min: parsedDuration,
        duration_sec: parsedDurationSec,
        distance_km: distanceKm,
        elevation_gain_m: null,
        avg_pace_sec_km: manualPaceSecKm,
        avg_speed_kmh: parsedSpeed,
        avg_cadence: parsedCadence,
        avg_hr: parsedHr,
        max_hr: null,
        calories_kcal: parsedCalories,
        resistance_level: parsedResistance,
        bike_type:
          session.discipline === "bike" && bikeType ? bikeType : null,
        swim_environment:
          session.discipline === "swim" && swimEnv ? swimEnv : null,
        rpe: Math.round(rpe),
        notes: mergedNotes || null,
        planned_session_id: session.id,
      });

      if (!res.ok) {
        setError(res.error);
        return;
      }

      onCompleted?.(res.data);
      router.refresh();
      onClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isSubmitting) {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isSubmitting, onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="complete-workout-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4 overscroll-contain"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSubmitting) {
          onClose();
        }
      }}
    >
      <div className="w-full sm:max-w-lg max-h-[92dvh] overflow-y-auto overscroll-contain rounded-t-2xl sm:rounded-xl border border-border bg-card text-card-foreground">
        {/* Encabezado */}
        <div className="sticky top-0 z-10 flex items-start justify-between gap-3 border-b border-border bg-card px-5 py-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium tracking-wide",
                  cfg.badgeClass
                )}
              >
                <Icon className="size-3" />
                {cfg.label}
              </span>
              <StatusBadge kind="session" status={session.status} />
            </div>
            <h2
              id="complete-workout-title"
              className="mt-2 font-display text-lg font-semibold tracking-tight text-foreground"
            >
              {session.title}
            </h2>
          </div>

          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={onClose}
            aria-label="Cerrar modal"
          >
            <X className="size-4" />
          </Button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          {error && (
            <p
              role="alert"
              className="rounded-lg border border-burgundy/30 bg-burgundy/12 px-3 py-2 text-xs text-burgundy"
            >
              {error}
            </p>
          )}

          {/* Meta planificada real */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-secondary/50 px-3.5 py-2.5 text-xs">
            <span className="text-[11px] font-medium uppercase tracking-[0.16em] text-muted-foreground">
              Objetivo planificado
            </span>
            <span className="font-mono text-foreground tabular-nums">
              {[
                session.target_duration_min != null &&
                  `${session.target_duration_min} min`,
                !isGym &&
                  session.target_distance_km != null &&
                  (isSwim
                    ? `${Math.round(Number(session.target_distance_km) * 1000)} m`
                    : `${Number(session.target_distance_km)} km`),
                session.target_rpe != null && `RPE ${session.target_rpe}`,
              ]
                .filter(Boolean)
                .join(" · ") || "Sin meta numérica"}
            </span>
          </div>

          {/* Temporizador de descanso integrado cuando la sesión es de Fuerza / Gimnasio */}
          {isGym && (
            <RestTimer
              initialSeconds={90}
              initialLabel={session.title}
              autoStart={false}
            />
          )}

          {isActiveSession ? (
            <>
              <div className={cn("grid gap-3", !isGym && "sm:grid-cols-2")}>
                <div>
                  <label
                    htmlFor="cw-duration"
                    className="mb-1.5 block text-xs font-medium text-foreground"
                  >
                    {isBike ? "TIME · Tiempo total (min / seg)" : "Duración real (min / seg)"}{" "}
                    <span className="text-primary">*</span>
                  </label>
                  <div className="flex items-center gap-2">
                    <Input
                      id="cw-duration"
                      type="number"
                      min={1}
                      max={720}
                      step={1}
                      required
                      placeholder="Ej. 45"
                      value={durationMin}
                      onChange={(e) => setDurationMin(e.target.value)}
                    />
                    <Input
                      id="cw-duration-sec"
                      type="number"
                      min={0}
                      max={59}
                      step={1}
                      aria-label="Segundos adicionales"
                      placeholder="00 s"
                      value={durationSec}
                      onChange={(e) => setDurationSec(e.target.value)}
                      className="w-24 shrink-0"
                    />
                  </div>
                </div>

                {!isGym && (
                  <div>
                    <label
                      htmlFor="cw-distance"
                      className="mb-1.5 block text-xs font-medium text-foreground"
                    >
                      {isSwim
                        ? "Distancia real (metros)"
                        : isBike
                          ? "DIST · Distancia (km)"
                          : "Distancia real (km)"}
                    </label>
                    <Input
                      id="cw-distance"
                      type="text"
                      inputMode="decimal"
                      placeholder={isSwim ? "Ej. 1500" : isBike ? "Ej. 22.50" : "Ej. 10.00"}
                      value={distanceInput}
                      onChange={(e) => setDistanceInput(e.target.value)}
                    />
                    {isSwim &&
                      parseDecimalInput(distanceInput) !== null && (
                        <p className="mt-1 text-[11px] text-muted-foreground tabular-nums">
                          Se guardará como{" "}
                          {((parseDecimalInput(distanceInput) ?? 0) / 1000).toFixed(2)} km
                        </p>
                      )}
                  </div>
                )}
              </div>

              {isRun && (
                <div>
                  <label
                    htmlFor="cw-pace"
                    className="mb-1.5 block text-xs font-medium text-foreground"
                  >
                    Ritmo medio (mm:ss /km)
                  </label>
                  <Input
                    id="cw-pace"
                    type="text"
                    inputMode="text"
                    placeholder={autoRunPace ? `${autoRunPace} (auto)` : "Ej. 5:25"}
                    value={paceInput}
                    onChange={(e) => setPaceInput(e.target.value)}
                    className="font-mono tabular-nums"
                  />
                </div>
              )}

              {/* Métricas prioritarias Evolution Pro para Ciclismo */}
              {isBike && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 rounded-lg border border-border bg-secondary/40 p-3.5">
                  <div>
                    <label
                      htmlFor="cw-cadence"
                      className="mb-1.5 block text-[11px] font-medium text-foreground"
                    >
                      RPM · Cadencia media
                    </label>
                    <Input
                      id="cw-cadence"
                      type="number"
                      min={1}
                      max={200}
                      step={1}
                      placeholder="88"
                      value={avgCadence}
                      onChange={(e) => setAvgCadence(e.target.value)}
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="cw-speed"
                      className="mb-1.5 block text-[11px] font-medium text-foreground"
                    >
                      SPEED · Vel. (km/h)
                    </label>
                    <Input
                      id="cw-speed"
                      type="number"
                      min={0}
                      max={90}
                      step={0.1}
                      placeholder={autoBikeSpeed ? `${autoBikeSpeed} auto` : "30.0"}
                      value={avgSpeedKmh}
                      onChange={(e) => setAvgSpeedKmh(e.target.value)}
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="cw-calories"
                      className="mb-1.5 block text-[11px] font-medium text-foreground"
                    >
                      CAL · Calorías (kcal)
                    </label>
                    <Input
                      id="cw-calories"
                      type="number"
                      min={0}
                      step={1}
                      placeholder="420"
                      value={caloriesKcal}
                      onChange={(e) => setCaloriesKcal(e.target.value)}
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="cw-resistance"
                      className="mb-1.5 block text-[11px] font-medium text-foreground"
                    >
                      Resistencia percibida
                    </label>
                    <Input
                      id="cw-resistance"
                      type="text"
                      placeholder="Ej. Nivel 6"
                      value={resistanceLevel}
                      onChange={(e) => setResistanceLevel(e.target.value)}
                    />
                  </div>

                  <div className="col-span-2 sm:col-span-4 flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-border/60">
                    <div className="flex items-center gap-2">
                      <label
                        htmlFor="cw-bike-type"
                        className="text-[11px] font-medium text-muted-foreground"
                      >
                        Bicicleta:
                      </label>
                      <select
                        id="cw-bike-type"
                        value={bikeType}
                        onChange={(e) =>
                          setBikeType(e.target.value as BikeType | "")
                        }
                        className="h-8 rounded-md border border-input bg-background px-2.5 text-xs text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                      >
                        {BIKE_TYPE_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    {autoBikeSpeed && avgSpeedKmh.trim() === "" && (
                      <span className="font-mono text-[11px] text-primary tabular-nums">
                        Vel. calculada: {autoBikeSpeed} km/h
                      </span>
                    )}
                  </div>
                </div>
              )}

              {/* RPE entero 1-10 */}
              <div className="rounded-lg border border-border bg-secondary/40 p-3.5 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <label
                    htmlFor="cw-rpe"
                    className="font-medium text-foreground"
                  >
                    Esfuerzo percibido (RPE 1–10):{" "}
                    <strong className="font-mono text-primary tabular-nums">
                      {rpe} / 10
                    </strong>
                  </label>
                  {estimatedSrpe !== null && (
                    <span className="text-[11px] text-muted-foreground tabular-nums">
                      Carga estimada (sRPE):{" "}
                      <strong className="text-foreground">{estimatedSrpe}</strong>
                    </span>
                  )}
                </div>
                <input
                  id="cw-rpe"
                  type="range"
                  min={1}
                  max={10}
                  step={1}
                  value={rpe}
                  onChange={(e) => setRpe(Math.round(Number(e.target.value)))}
                  className="w-full accent-primary cursor-pointer"
                />
                <p className="text-[11px] text-muted-foreground">
                  {RPE_DESCRIPTIONS[rpe]}
                </p>
              </div>

              {/* Campos opcionales reales según disciplina */}
              {isBike ? (
                <details className="rounded-lg border border-border bg-secondary/25 px-3.5 py-2.5 text-xs">
                  <summary className="cursor-pointer select-none font-medium text-muted-foreground hover:text-foreground">
                    Métricas opcionales exteriores / Strava (FC promedio, Potencia W)
                  </summary>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="cw-hr"
                        className="mb-1.5 block text-xs font-medium text-muted-foreground"
                      >
                        FC promedio (ppm · opcional)
                      </label>
                      <Input
                        id="cw-hr"
                        type="number"
                        min={30}
                        max={240}
                        step={1}
                        placeholder="Opcional"
                        value={avgHr}
                        onChange={(e) => setAvgHr(e.target.value)}
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="cw-power"
                        className="mb-1.5 block text-xs font-medium text-muted-foreground"
                      >
                        Potencia media (W · opcional)
                      </label>
                      <Input
                        id="cw-power"
                        type="number"
                        min={1}
                        max={1500}
                        step={1}
                        placeholder="Opcional"
                        value={powerWatts}
                        onChange={(e) => setPowerWatts(e.target.value)}
                      />
                    </div>
                  </div>
                </details>
              ) : (
                <div className={cn("grid gap-3", !isGym && "sm:grid-cols-2")}>
                  <div>
                    <label
                      htmlFor="cw-hr"
                      className="mb-1.5 block text-xs font-medium text-muted-foreground"
                    >
                      FC promedio (ppm · opcional)
                    </label>
                    <Input
                      id="cw-hr"
                      type="number"
                      min={30}
                      max={240}
                      step={1}
                      placeholder="Opcional"
                      value={avgHr}
                      onChange={(e) => setAvgHr(e.target.value)}
                    />
                  </div>

                  {(session.discipline === "run" ||
                    session.discipline === "brick") && (
                    <div>
                      <label
                        htmlFor="cw-cadence"
                        className="mb-1.5 block text-xs font-medium text-muted-foreground"
                      >
                        Cadencia media (spm · opcional)
                      </label>
                      <Input
                        id="cw-cadence"
                        type="number"
                        min={1}
                        max={260}
                        step={1}
                        placeholder="Opcional"
                        value={avgCadence}
                        onChange={(e) => setAvgCadence(e.target.value)}
                      />
                    </div>
                  )}

                  {session.discipline === "swim" && (
                    <div>
                      <label
                        htmlFor="cw-swim-env"
                        className="mb-1.5 block text-xs font-medium text-muted-foreground"
                      >
                        Entorno de natación (opcional)
                      </label>
                      <select
                        id="cw-swim-env"
                        value={swimEnv}
                        onChange={(e) =>
                          setSwimEnv(e.target.value as SwimEnvironment | "")
                        }
                        className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                      >
                        <option value="">Sin especificar</option>
                        {SWIM_ENV_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>
              )}

              <div>
                <label
                  htmlFor="cw-notes"
                  className="mb-1.5 block text-xs font-medium text-muted-foreground"
                >
                  Sensaciones y notas
                </label>
                <Textarea
                  id="cw-notes"
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Sensaciones durante la sesión, nivel de resistencia, cadencia o molestias..."
                />
              </div>
            </>
          ) : (
            <div className="space-y-3 rounded-lg border border-border bg-secondary/40 p-4 text-xs text-muted-foreground">
              <p>
                Confirmar el día de descanso programado preservará tu racha
                activa sin penalización.
              </p>
            </div>
          )}

          {/* Acciones */}
          <div className="flex items-center justify-end gap-2.5 border-t border-border pt-4">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onClose}
              disabled={isSubmitting}
            >
              Cancelar
            </Button>
            <Button type="submit" size="sm" disabled={isSubmitting}>
              {isSubmitting ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  Guardando...
                </>
              ) : (
                <>
                  <CheckCircle2 className="size-4" />
                  Guardar y completar sesión
                </>
              )}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
