"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Dumbbell,
  Timer,
  Plus,
  Trash2,
  Check,
  X,
  ChevronDown,
  ChevronUp,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Flame,
  CalendarCheck,
  Weight,
} from "lucide-react";
import {
  GYM_TEMPLATES,
  type GymTemplate,
  type GymTemplateExercise,
} from "@/lib/gym-templates";
import { formatShortDateES } from "@/lib/date-utils";
import {
  deleteActivity,
  logGymSession,
  type GymActivityWithSets,
  type GymSetPayload,
} from "@/app/(app)/gym/actions";
import { RestTimer, type RestTimerTrigger } from "@/components/gym/RestTimer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { PlannedSession } from "@/types/database";

interface DraftSet {
  id: string;
  weightKg: string;
  reps: string;
  durationSec: string;
  rir: string;
  done: boolean;
}

interface DraftExercise {
  key: string;
  name: string;
  muscleGroup: string;
  equipment: string;
  targetRepsLabel: string;
  targetRirLabel: string;
  restSec: number;
  isUnilateral: boolean;
  isTimed: boolean;
  sets: DraftSet[];
}

function buildDraftFromTemplate(template: GymTemplate): DraftExercise[] {
  return template.exercises.map((ex: GymTemplateExercise) => ({
    key: ex.key,
    name: ex.name,
    muscleGroup: ex.muscleGroup,
    equipment: ex.equipment,
    targetRepsLabel: ex.targetRepsLabel,
    targetRirLabel: ex.targetRirLabel,
    restSec: ex.restSec,
    isUnilateral: ex.isUnilateral,
    isTimed: ex.isTimed,
    sets: Array.from({ length: ex.targetSets }, (_, idx) => ({
      id: `${ex.key}-${idx + 1}`,
      weightKg: "",
      reps: ex.defaultReps !== null ? String(ex.defaultReps) : "",
      durationSec:
        ex.defaultDurationSec !== null ? String(ex.defaultDurationSec) : "",
      rir: String(ex.defaultRir),
      done: false,
    })),
  }));
}

interface GymViewProps {
  initialHistory: GymActivityWithSets[];
  weeklyPlannedGymSessions: PlannedSession[];
  initialTodayISO: string;
}

export function GymView({
  initialHistory,
  weeklyPlannedGymSessions,
  initialTodayISO,
}: GymViewProps) {
  const router = useRouter();

  const [history, setHistory] =
    React.useState<GymActivityWithSets[]>(initialHistory);
  const [plannedOptions, setPlannedOptions] = React.useState<PlannedSession[]>(
    weeklyPlannedGymSessions
  );

  const [selectedTemplateId, setSelectedTemplateId] = React.useState<
    GymTemplate["id"]
  >(GYM_TEMPLATES[0].id);

  const [activityDate, setActivityDate] = React.useState(initialTodayISO);
  const [title, setTitle] = React.useState(GYM_TEMPLATES[0].name);
  const [durationMin, setDurationMin] = React.useState(
    String(GYM_TEMPLATES[0].estimatedDurationMin)
  );
  const [rpe, setRpe] = React.useState("7");
  const [plannedSessionId, setPlannedSessionId] = React.useState("");
  const [notes, setNotes] = React.useState("");
  const [exercises, setExercises] = React.useState<DraftExercise[]>(() =>
    buildDraftFromTemplate(GYM_TEMPLATES[0])
  );

  const [timerTrigger, setTimerTrigger] =
    React.useState<RestTimerTrigger | null>(null);
  const [isSaving, setIsSaving] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [successMessage, setSuccessMessage] = React.useState<string | null>(
    null
  );

  // Estado del historial colapsable y borrado
  const [expandedIds, setExpandedIds] = React.useState<Record<string, boolean>>(
    {}
  );
  const [confirmDeleteId, setConfirmDeleteId] = React.useState<string | null>(
    null
  );
  const [deletingId, setDeletingId] = React.useState<string | null>(null);

  const handleSelectTemplate = (template: GymTemplate) => {
    setSelectedTemplateId(template.id);
    setTitle(template.name);
    setDurationMin(String(template.estimatedDurationMin));
    setExercises(buildDraftFromTemplate(template));
    setErrorMessage(null);
    setSuccessMessage(null);
  };

  const triggerRestTimer = (seconds: number, label: string) => {
    setTimerTrigger((prev) => ({
      seconds,
      label,
      nonce: (prev?.nonce ?? 0) + 1,
    }));
  };

  const updateSetField = (
    exIdx: number,
    setIdx: number,
    field: keyof Omit<DraftSet, "id" | "done">,
    value: string
  ) => {
    setExercises((prev) =>
      prev.map((ex, i) => {
        if (i !== exIdx) return ex;
        return {
          ...ex,
          sets: ex.sets.map((s, j) =>
            j === setIdx ? { ...s, [field]: value } : s
          ),
        };
      })
    );
  };

  const toggleSetDone = (exIdx: number, setIdx: number) => {
    const targetEx = exercises[exIdx];
    const targetSet = targetEx?.sets[setIdx];
    const willBeDone = targetSet ? !targetSet.done : false;

    setExercises((prev) =>
      prev.map((ex, i) => {
        if (i !== exIdx) return ex;
        return {
          ...ex,
          sets: ex.sets.map((s, j) =>
            j === setIdx ? { ...s, done: !s.done } : s
          ),
        };
      })
    );

    if (willBeDone && targetEx) {
      triggerRestTimer(targetEx.restSec, targetEx.name);
    }
  };

  const addSetToExercise = (exIdx: number) => {
    setExercises((prev) =>
      prev.map((ex, i) => {
        if (i !== exIdx) return ex;
        const last = ex.sets[ex.sets.length - 1];
        const nextNum = ex.sets.length + 1;
        return {
          ...ex,
          sets: [
            ...ex.sets,
            {
              id: `${ex.key}-${nextNum}-${Date.now()}`,
              weightKg: last?.weightKg ?? "",
              reps: last?.reps ?? "",
              durationSec: last?.durationSec ?? "",
              rir: last?.rir ?? "2",
              done: false,
            },
          ],
        };
      })
    );
  };

  const removeSetFromExercise = (exIdx: number, setIdx: number) => {
    setExercises((prev) =>
      prev.map((ex, i) => {
        if (i !== exIdx || ex.sets.length <= 1) return ex;
        return {
          ...ex,
          sets: ex.sets.filter((_, j) => j !== setIdx),
        };
      })
    );
  };

  // Vista previa en vivo de carga (rpe * duration_min) y volumen total levantado
  const parsedDuration = Number.parseInt(durationMin, 10);
  const parsedRpe = Number.parseInt(rpe, 10);
  const previewLoad =
    !Number.isNaN(parsedDuration) &&
    parsedDuration > 0 &&
    !Number.isNaN(parsedRpe) &&
    parsedRpe >= 1 &&
    parsedRpe <= 10
      ? parsedDuration * parsedRpe
      : null;

  const liveVolumeKg = React.useMemo(() => {
    let total = 0;
    for (const ex of exercises) {
      if (ex.isTimed) continue;
      for (const s of ex.sets) {
        const w = Number.parseFloat(s.weightKg);
        const r = Number.parseInt(s.reps, 10);
        if (!Number.isNaN(w) && w > 0 && !Number.isNaN(r) && r > 0) {
          total += w * r;
        }
      }
    }
    return Math.round(total * 10) / 10;
  }, [exercises]);

  const handleSaveSession = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    if (!title.trim()) {
      setErrorMessage("Ingresa un título para la sesión de gimnasio.");
      return;
    }

    if (Number.isNaN(parsedDuration) || parsedDuration <= 0) {
      setErrorMessage("La duración debe ser mayor a 0 minutos.");
      return;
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

    const flatSets: GymSetPayload[] = [];
    for (const ex of exercises) {
      ex.sets.forEach((s, idx) => {
        const w =
          s.weightKg.trim() === "" ? null : Number.parseFloat(s.weightKg);
        const r =
          !ex.isTimed && s.reps.trim() !== ""
            ? Number.parseInt(s.reps, 10)
            : null;
        const dur =
          ex.isTimed && s.durationSec.trim() !== ""
            ? Number.parseInt(s.durationSec, 10)
            : null;
        const rirVal =
          s.rir.trim() === "" ? null : Number.parseInt(s.rir, 10);

        const hasData =
          (w !== null && !Number.isNaN(w)) ||
          (r !== null && !Number.isNaN(r)) ||
          (dur !== null && !Number.isNaN(dur));

        if (hasData) {
          flatSets.push({
            exercise_name: ex.name,
            muscle_group: ex.muscleGroup,
            equipment: ex.equipment,
            is_unilateral: ex.isUnilateral,
            set_number: idx + 1,
            reps: r !== null && !Number.isNaN(r) ? r : null,
            weight_kg: w !== null && !Number.isNaN(w) ? w : null,
            rir: rirVal !== null && !Number.isNaN(rirVal) ? rirVal : null,
            rest_sec: ex.restSec,
            duration_sec: dur !== null && !Number.isNaN(dur) ? dur : null,
          });
        }
      });
    }

    if (flatSets.length === 0) {
      setErrorMessage(
        "Llena al menos una serie (peso, repeticiones o segundos) para guardar."
      );
      return;
    }

    setIsSaving(true);
    try {
      const res = await logGymSession({
        activity_date: activityDate,
        title: title.trim(),
        duration_min: parsedDuration,
        rpe: rpeVal,
        notes: notes.trim() || null,
        planned_session_id: plannedSessionId || null,
        sets: flatSets,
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
      setNotes("");
      const currentTpl =
        GYM_TEMPLATES.find((t) => t.id === selectedTemplateId) ??
        GYM_TEMPLATES[0];
      setExercises(buildDraftFromTemplate(currentTpl));
      setSuccessMessage("Sesión de gimnasio guardada correctamente.");
      router.refresh();
    } catch {
      setErrorMessage("Ocurrió un error inesperado al guardar la sesión.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteHistoryItem = async (id: string) => {
    setDeletingId(id);
    setErrorMessage(null);
    try {
      const res = await deleteActivity(id);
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

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="space-y-6">
      {/* Encabezado */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-b border-border pb-4">
        <div className="flex items-center gap-3">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20">
            <Dumbbell className="size-5" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
              Gimnasio
            </h1>
            <p className="text-xs sm:text-sm text-muted-foreground">
              Rutina PPL + Upper/Lower · Registro rápido de series y cargas
            </p>
          </div>
        </div>
        {liveVolumeKg > 0 && (
          <Badge variant="outline" className="w-fit gap-1.5 py-1 px-3 text-xs">
            <Weight className="size-3.5 text-primary" />
            <span>
              Volumen actual: <strong>{liveVolumeKg.toLocaleString("es-CO")} kg</strong>
            </span>
          </Badge>
        )}
      </div>

      {/* Temporizador de descanso integrado */}
      <RestTimer
        key={timerTrigger?.nonce ?? 0}
        initialSeconds={timerTrigger?.seconds ?? 90}
        initialLabel={timerTrigger?.label ?? null}
        autoStart={Boolean(timerTrigger)}
      />

      {/* Selector de Plantilla (5 tarjetas rápidas) */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            1. Selecciona tu rutina
          </h2>
          <span className="text-xs text-muted-foreground">
            5 días · PPL + Upper/Lower
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          {GYM_TEMPLATES.map((template) => {
            const isSelected = template.id === selectedTemplateId;
            return (
              <button
                key={template.id}
                type="button"
                onClick={() => handleSelectTemplate(template)}
                className={cn(
                  "flex flex-col items-start rounded-xl border p-3 text-left transition-all cursor-pointer",
                  isSelected
                    ? "border-primary bg-primary/10 shadow-2xs"
                    : "border-border bg-card hover:border-foreground/20 hover:bg-accent/50"
                )}
              >
                <span
                  className={cn(
                    "text-[11px] font-semibold uppercase tracking-wider",
                    isSelected ? "text-primary" : "text-muted-foreground"
                  )}
                >
                  {template.dayLabel}
                </span>
                <span className="text-sm font-bold text-foreground mt-0.5">
                  {template.shortTitle}
                </span>
                <span className="text-[11px] text-muted-foreground mt-1 line-clamp-1">
                  {template.exercises.length} ejercicios
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Alertas */}
      {errorMessage && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          <AlertCircle className="size-4 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {successMessage && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-400"
        >
          <CheckCircle2 className="size-4 shrink-0" />
          <span>{successMessage}</span>
        </div>
      )}

      {/* Formulario principal de registro */}
      <form onSubmit={handleSaveSession} className="space-y-5">
        {/* Datos generales */}
        <Card className="p-4 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="gym-title">Rutina / Título *</Label>
              <Input
                id="gym-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                disabled={isSaving}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="gym-date">Fecha *</Label>
              <Input
                id="gym-date"
                type="date"
                value={activityDate}
                onChange={(e) => setActivityDate(e.target.value)}
                required
                disabled={isSaving}
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1.5">
                <Label htmlFor="gym-duration">Min *</Label>
                <Input
                  id="gym-duration"
                  type="number"
                  min={1}
                  step={1}
                  value={durationMin}
                  onChange={(e) => setDurationMin(e.target.value)}
                  required
                  disabled={isSaving}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="gym-rpe">RPE (1–10)</Label>
                <Input
                  id="gym-rpe"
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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
            <div className="space-y-1.5">
              <Label htmlFor="gym-planned-link" className="inline-flex items-center gap-1.5">
                <CalendarCheck className="size-3.5 text-muted-foreground" />
                <span>Vincular con sesión planificada (opcional)</span>
              </Label>
              <select
                id="gym-planned-link"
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

            <div className="flex items-center justify-between rounded-lg border border-border bg-muted/40 px-3.5 py-2.5 text-xs">
              <span className="text-muted-foreground inline-flex items-center gap-1.5">
                <Flame className="size-3.5 text-primary" />
                Carga estimada (RPE × min)
              </span>
              <span className="font-mono text-sm font-bold text-foreground">
                {previewLoad !== null ? `${previewLoad} UA` : "—"}
              </span>
            </div>
          </div>
        </Card>

        {/* Lista de ejercicios precargados */}
        <div className="space-y-3">
          {exercises.map((ex, exIdx) => (
            <Card key={ex.key} className="p-3.5 sm:p-4 space-y-3">
              {/* Cabecera del ejercicio */}
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-b border-border/70 pb-2.5">
                <div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <h3 className="text-sm font-bold text-foreground">
                      {exIdx + 1}. {ex.name}
                    </h3>
                    {ex.isUnilateral && (
                      <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
                        Unilateral
                      </Badge>
                    )}
                    {ex.isTimed && (
                      <Badge variant="accent" className="text-[10px] px-1.5 py-0">
                        Por tiempo
                      </Badge>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {ex.muscleGroup} · {ex.equipment} · Objetivo{" "}
                    <strong className="text-foreground">{ex.targetRepsLabel}</strong>{" "}
                    ({ex.targetRirLabel})
                  </p>
                </div>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-8 text-xs w-fit shrink-0"
                  onClick={() => triggerRestTimer(ex.restSec, ex.name)}
                >
                  <Timer className="size-3.5 text-primary" />
                  <span>Descanso {ex.restSec}s</span>
                </Button>
              </div>

              {/* Encabezado de columnas de series */}
              <div className="grid grid-cols-12 gap-1.5 sm:gap-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground px-1">
                <div className="col-span-1 text-center">#</div>
                <div className="col-span-4">Peso (kg)</div>
                <div className="col-span-3">
                  {ex.isTimed ? "Seg" : "Reps"}
                </div>
                <div className="col-span-2">RIR</div>
                <div className="col-span-2 text-right">OK</div>
              </div>

              {/* Filas de series */}
              <div className="space-y-1.5">
                {ex.sets.map((setItem, setIdx) => (
                  <div
                    key={setItem.id}
                    className={cn(
                      "grid grid-cols-12 gap-1.5 sm:gap-2 items-center rounded-lg p-1 transition-colors",
                      setItem.done && "bg-emerald-500/8"
                    )}
                  >
                    <div className="col-span-1 text-center text-xs font-mono font-semibold text-muted-foreground">
                      {setIdx + 1}
                    </div>

                    <div className="col-span-4">
                      <Input
                        type="number"
                        inputMode="decimal"
                        min={0}
                        step={0.5}
                        placeholder="0"
                        value={setItem.weightKg}
                        onChange={(e) =>
                          updateSetField(exIdx, setIdx, "weightKg", e.target.value)
                        }
                        disabled={isSaving}
                        className="h-9 text-sm px-2.5"
                        aria-label={`Peso serie ${setIdx + 1} de ${ex.name}`}
                      />
                    </div>

                    <div className="col-span-3">
                      {ex.isTimed ? (
                        <Input
                          type="number"
                          inputMode="numeric"
                          min={0}
                          step={1}
                          placeholder="30"
                          value={setItem.durationSec}
                          onChange={(e) =>
                            updateSetField(
                              exIdx,
                              setIdx,
                              "durationSec",
                              e.target.value
                            )
                          }
                          disabled={isSaving}
                          className="h-9 text-sm px-2.5"
                          aria-label={`Segundos serie ${setIdx + 1} de ${ex.name}`}
                        />
                      ) : (
                        <Input
                          type="number"
                          inputMode="numeric"
                          min={0}
                          step={1}
                          placeholder="10"
                          value={setItem.reps}
                          onChange={(e) =>
                            updateSetField(exIdx, setIdx, "reps", e.target.value)
                          }
                          disabled={isSaving}
                          className="h-9 text-sm px-2.5"
                          aria-label={`Repeticiones serie ${setIdx + 1} de ${ex.name}`}
                        />
                      )}
                    </div>

                    <div className="col-span-2">
                      <Input
                        type="number"
                        inputMode="numeric"
                        min={0}
                        max={5}
                        step={1}
                        placeholder="2"
                        value={setItem.rir}
                        onChange={(e) =>
                          updateSetField(exIdx, setIdx, "rir", e.target.value)
                        }
                        disabled={isSaving}
                        className="h-9 text-sm px-2"
                        aria-label={`RIR serie ${setIdx + 1} de ${ex.name}`}
                      />
                    </div>

                    <div className="col-span-2 flex items-center justify-end gap-1">
                      <button
                        type="button"
                        onClick={() => toggleSetDone(exIdx, setIdx)}
                        disabled={isSaving}
                        aria-label={`Marcar serie ${setIdx + 1} completada`}
                        className={cn(
                          "flex size-8 items-center justify-center rounded-lg border transition-colors cursor-pointer",
                          setItem.done
                            ? "border-emerald-500 bg-emerald-500 text-white"
                            : "border-border bg-background text-muted-foreground hover:border-foreground/30"
                        )}
                      >
                        <Check className="size-4" />
                      </button>

                      {ex.sets.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeSetFromExercise(exIdx, setIdx)}
                          disabled={isSaving}
                          aria-label={`Quitar serie ${setIdx + 1}`}
                          className="hidden sm:flex size-8 items-center justify-center rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 cursor-pointer"
                        >
                          <X className="size-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* Botón añadir serie */}
              <div className="pt-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => addSetToExercise(exIdx)}
                  disabled={isSaving}
                  className="h-7 px-2 text-xs text-muted-foreground hover:text-foreground"
                >
                  <Plus className="size-3.5" />
                  <span>Añadir serie</span>
                </Button>
              </div>
            </Card>
          ))}
        </div>

        {/* Notas y botón de guardado */}
        <Card className="p-4 space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="gym-notes">Notas de la sesión (opcional)</Label>
            <Textarea
              id="gym-notes"
              placeholder="Sensaciones en rodilla/tobillo, ajustes de máquina, progreso de carga..."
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
                <span>Guardando entrenamiento...</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="size-4" />
                <span>Guardar sesión de gimnasio</span>
              </>
            )}
          </Button>
        </Card>
      </form>

      {/* Historial reciente de Gimnasio */}
      <section className="space-y-3 pt-2">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold tracking-tight text-foreground">
            Historial reciente de Gimnasio
          </h2>
          <span className="text-xs text-muted-foreground">
            {history.length}{" "}
            {history.length === 1 ? "sesión registrada" : "sesiones registradas"}
          </span>
        </div>

        {history.length === 0 ? (
          <Card className="p-6 text-center text-sm text-muted-foreground">
            Aún no has registrado sesiones de gimnasio. Selecciona una rutina arriba y guarda tu primer entrenamiento.
          </Card>
        ) : (
          <div className="space-y-2.5">
            {history.map((activity) => {
              const isExpanded = Boolean(expandedIds[activity.id]);
              const totalVolume = activity.sets.reduce((acc, s) => {
                const reps = s.reps ?? 0;
                const weight = Number(s.weight_kg ?? 0);
                return acc + reps * weight;
              }, 0);

              // Agrupar sets por ejercicio
              const grouped = new Map<
                string,
                GymActivityWithSets["sets"]
              >();
              for (const s of activity.sets) {
                const list = grouped.get(s.exercise_name) ?? [];
                list.push(s);
                grouped.set(s.exercise_name, list);
              }

              return (
                <Card key={activity.id} className="overflow-hidden">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between p-4">
                    <button
                      type="button"
                      onClick={() => toggleExpand(activity.id)}
                      className="flex flex-1 items-start gap-3 text-left cursor-pointer"
                    >
                      <div className="mt-0.5 text-muted-foreground">
                        {isExpanded ? (
                          <ChevronUp className="size-4" />
                        ) : (
                          <ChevronDown className="size-4" />
                        )}
                      </div>
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-bold text-foreground">
                            {activity.title}
                          </span>
                          <span className="text-xs text-muted-foreground">
                            · {formatShortDateES(activity.activity_date)}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                          <span>{activity.duration_min} min</span>
                          {activity.rpe !== null && (
                            <span>· RPE {activity.rpe}/10</span>
                          )}
                          {activity.session_load !== null &&
                            activity.session_load > 0 && (
                              <span>· Carga {activity.session_load}</span>
                            )}
                          <span>
                            · Volumen{" "}
                            <strong className="text-foreground">
                              {Math.round(totalVolume).toLocaleString("es-CO")}{" "}
                              kg
                            </strong>
                          </span>
                          <span>· {activity.sets.length} series</span>
                        </div>
                      </div>
                    </button>

                    {/* Botón eliminar con confirmación inline */}
                    <div className="flex items-center justify-end gap-1">
                      {confirmDeleteId === activity.id ? (
                        <div className="flex items-center gap-1 rounded-md bg-destructive/10 px-2 py-1">
                          <span className="text-xs font-medium text-destructive">
                            ¿Eliminar?
                          </span>
                          <Button
                            type="button"
                            size="icon"
                            variant="destructive"
                            className="size-6"
                            disabled={deletingId === activity.id}
                            onClick={() => handleDeleteHistoryItem(activity.id)}
                            aria-label="Confirmar borrado"
                          >
                            {deletingId === activity.id ? (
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
                          className="size-8 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                          onClick={() => setConfirmDeleteId(activity.id)}
                          aria-label="Eliminar sesión"
                        >
                          <Trash2 className="size-4" />
                        </Button>
                      )}
                    </div>
                  </div>

                  {/* Detalle colapsable de series */}
                  {isExpanded && (
                    <div className="border-t border-border bg-muted/30 px-4 py-3 space-y-3">
                      {activity.notes && (
                        <p className="text-xs text-muted-foreground italic">
                          &ldquo;{activity.notes}&rdquo;
                        </p>
                      )}
                      <div className="grid gap-2.5 sm:grid-cols-2">
                        {Array.from(grouped.entries()).map(
                          ([exerciseName, exSets]) => (
                            <div
                              key={exerciseName}
                              className="rounded-lg border border-border bg-card p-2.5 space-y-1.5"
                            >
                              <p className="text-xs font-semibold text-foreground">
                                {exerciseName}
                              </p>
                              <div className="flex flex-wrap gap-1.5">
                                {exSets.map((s) => (
                                  <span
                                    key={s.id}
                                    className="inline-flex items-center rounded-md bg-muted px-2 py-0.5 text-[11px] font-mono text-foreground"
                                  >
                                    S{s.set_number}:{" "}
                                    {s.duration_sec !== null
                                      ? `${s.duration_sec}s`
                                      : `${s.weight_kg ?? 0}kg × ${s.reps ?? 0}`}
                                    {s.rir !== null ? ` (RIR ${s.rir})` : ""}
                                  </span>
                                ))}
                              </div>
                            </div>
                          )
                        )}
                      </div>
                    </div>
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
