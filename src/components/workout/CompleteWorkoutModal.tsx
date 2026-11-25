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
import type {
  BikeType,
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
  onCompleted?: () => void;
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
  { value: "road", label: "Ruta" },
  { value: "mtb", label: "MTB" },
  { value: "stationary", label: "Estática / Rodillo" },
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

  const [durationMin, setDurationMin] = React.useState<string>(
    session.target_duration_min != null
      ? String(session.target_duration_min)
      : ""
  );
  const [distanceInput, setDistanceInput] =
    React.useState<string>(initialDistanceInput);
  const [rpe, setRpe] = React.useState<number>(
    session.target_rpe != null
      ? Math.min(10, Math.max(1, Math.round(session.target_rpe)))
      : 6
  );
  const [avgHr, setAvgHr] = React.useState<string>("");
  const [avgCadence, setAvgCadence] = React.useState<string>("");
  const [bikeType, setBikeType] = React.useState<BikeType | "">("");
  const [swimEnv, setSwimEnv] = React.useState<SwimEnvironment | "">("");
  const [notes, setNotes] = React.useState<string>(session.notes ?? "");
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const cfg = DISCIPLINE_CONFIG[session.discipline];
  const Icon = cfg.icon;

  const parsedDuration = Math.round(Number(durationMin));
  const estimatedSrpe =
    Number.isInteger(parsedDuration) && parsedDuration > 0
      ? parsedDuration * rpe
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

      let distanceKm: number | null = null;
      if (!isGym && distanceInput.trim() !== "") {
        const rawDist = Number(distanceInput);
        if (Number.isNaN(rawDist) || rawDist < 0) {
          setError("La distancia ingresada no es válida.");
          return;
        }
        // Si es natación el input está en metros → convertimos a km antes de guardar
        distanceKm = isSwim
          ? Math.round((rawDist / 1000) * 100) / 100
          : Math.round(rawDist * 100) / 100;
      }

      const parsedHr =
        avgHr.trim() !== "" ? Math.round(Number(avgHr)) : null;
      const parsedCadence =
        !isGym && avgCadence.trim() !== ""
          ? Math.round(Number(avgCadence))
          : null;

      // logEnduranceActivity inserta en completed_activities SIN enviar session_load
      // y actualiza planned_sessions.status = 'completed'.
      const res = await logEnduranceActivity({
        activity_date: session.scheduled_date,
        discipline: session.discipline as EnduranceDiscipline,
        title: session.title,
        duration_min: parsedDuration,
        distance_km: distanceKm,
        elevation_gain_m: null,
        avg_cadence: parsedCadence,
        avg_hr: parsedHr,
        max_hr: null,
        bike_type:
          session.discipline === "bike" && bikeType ? bikeType : null,
        swim_environment:
          session.discipline === "swim" && swimEnv ? swimEnv : null,
        rpe: Math.round(rpe),
        notes: notes.trim() || null,
        planned_session_id: session.id,
      });

      if (!res.ok) {
        setError(res.error);
        return;
      }

      onCompleted?.();
      router.refresh();
      onClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="complete-workout-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 overflow-y-auto"
    >
      <div className="w-full max-w-lg rounded-xl border border-border bg-card text-card-foreground overflow-hidden">
        {/* Encabezado */}
        <div className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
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
                    Duración real (min) <span className="text-primary">*</span>
                  </label>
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
                </div>

                {!isGym && (
                  <div>
                    <label
                      htmlFor="cw-distance"
                      className="mb-1.5 block text-xs font-medium text-foreground"
                    >
                      {isSwim
                        ? "Distancia real (metros)"
                        : "Distancia real (km)"}
                    </label>
                    <Input
                      id="cw-distance"
                      type="number"
                      min={0}
                      step={isSwim ? 25 : 0.01}
                      placeholder={isSwim ? "Ej. 1500" : "Ej. 10"}
                      value={distanceInput}
                      onChange={(e) => setDistanceInput(e.target.value)}
                    />
                    {isSwim &&
                      distanceInput.trim() !== "" &&
                      !Number.isNaN(Number(distanceInput)) && (
                        <p className="mt-1 text-[11px] text-muted-foreground tabular-nums">
                          Se guardará como{" "}
                          {(Number(distanceInput) / 1000).toFixed(2)} km
                        </p>
                      )}
                  </div>
                )}
              </div>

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
                  session.discipline === "bike" ||
                  session.discipline === "brick") && (
                  <div>
                    <label
                      htmlFor="cw-cadence"
                      className="mb-1.5 block text-xs font-medium text-muted-foreground"
                    >
                      {session.discipline === "bike"
                        ? "Cadencia media (rpm · opcional)"
                        : "Cadencia media (spm · opcional)"}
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

                {session.discipline === "bike" && (
                  <div className="sm:col-span-2">
                    <label
                      htmlFor="cw-bike-type"
                      className="mb-1.5 block text-xs font-medium text-muted-foreground"
                    >
                      Tipo de bicicleta (opcional)
                    </label>
                    <select
                      id="cw-bike-type"
                      value={bikeType}
                      onChange={(e) =>
                        setBikeType(e.target.value as BikeType | "")
                      }
                      className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                    >
                      <option value="">Sin especificar</option>
                      {BIKE_TYPE_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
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
                  placeholder="Sensaciones durante la sesión, ejercicios clave, cargas o molestias..."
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
