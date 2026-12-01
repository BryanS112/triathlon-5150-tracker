"use client";

import * as React from "react";
import { X, Loader2, AlertCircle, Trash2 } from "lucide-react";
import {
  DISCIPLINE_CONFIG,
  DISCIPLINE_LIST,
  SESSION_STATUS_CONFIG,
  SESSION_STATUS_LIST,
} from "@/lib/constants";
import { toTimeInputValue } from "@/lib/date-utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import type {
  Discipline,
  PlannedSession,
  PlannedSessionInput,
  SessionStatus,
} from "@/types/database";

interface SessionModalProps {
  open: boolean;
  onClose: () => void;
  initialSession: PlannedSession | null;
  defaultDate: string; // YYYY-MM-DD
  onSubmit: (
    data: PlannedSessionInput,
    sessionId?: string
  ) => Promise<{ ok: boolean; error?: string }>;
  onDelete?: (sessionId: string) => Promise<void>;
}

export function SessionModal({
  open,
  onClose,
  initialSession,
  defaultDate,
  onSubmit,
  onDelete,
}: SessionModalProps) {
  const isEditing = Boolean(initialSession);

  const [scheduledDate, setScheduledDate] = React.useState(
    initialSession?.scheduled_date ?? defaultDate
  );
  const [scheduledTime, setScheduledTime] = React.useState(
    toTimeInputValue(initialSession?.scheduled_time ?? null)
  );
  const [discipline, setDiscipline] = React.useState<Discipline>(
    initialSession?.discipline ?? "run"
  );
  const [title, setTitle] = React.useState(initialSession?.title ?? "");
  const [durationMin, setDurationMin] = React.useState(
    initialSession?.target_duration_min !== null &&
      initialSession?.target_duration_min !== undefined
      ? String(initialSession.target_duration_min)
      : ""
  );
  const [distanceKm, setDistanceKm] = React.useState(
    initialSession?.target_distance_km !== null &&
      initialSession?.target_distance_km !== undefined
      ? String(initialSession.target_distance_km)
      : ""
  );
  const [targetRpe, setTargetRpe] = React.useState(
    initialSession?.target_rpe !== null &&
      initialSession?.target_rpe !== undefined
      ? String(initialSession.target_rpe)
      : ""
  );
  const [status, setStatus] = React.useState<SessionStatus>(
    initialSession?.status ?? "planned"
  );
  const [notes, setNotes] = React.useState(initialSession?.notes ?? "");

  const [isSaving, setIsSaving] = React.useState(false);
  const [isDeleting, setIsDeleting] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isSaving && !isDeleting) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, isSaving, isDeleting, onClose]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!title.trim()) {
      setErrorMessage("Ingresa un título para la sesión.");
      return;
    }

    if (!scheduledDate) {
      setErrorMessage("Selecciona la fecha de la sesión.");
      return;
    }

    const parsedDuration =
      durationMin.trim() === "" ? null : Number.parseInt(durationMin, 10);
    if (
      parsedDuration !== null &&
      (Number.isNaN(parsedDuration) || parsedDuration < 0)
    ) {
      setErrorMessage("La duración debe ser un número entero mayor o igual a 0.");
      return;
    }

    const parsedDistance =
      distanceKm.trim() === "" ? null : Number.parseFloat(distanceKm);
    if (
      parsedDistance !== null &&
      (Number.isNaN(parsedDistance) || parsedDistance < 0)
    ) {
      setErrorMessage("La distancia debe ser un número mayor o igual a 0.");
      return;
    }

    const parsedRpe =
      targetRpe.trim() === "" ? null : Number.parseInt(targetRpe, 10);
    if (
      parsedRpe !== null &&
      (Number.isNaN(parsedRpe) || parsedRpe < 1 || parsedRpe > 10)
    ) {
      setErrorMessage("El RPE objetivo debe estar entre 1 y 10.");
      return;
    }

    setIsSaving(true);
    try {
      const payload: PlannedSessionInput = {
        scheduled_date: scheduledDate,
        scheduled_time: scheduledTime.trim() ? scheduledTime.trim() : null,
        discipline,
        title: title.trim(),
        target_duration_min: parsedDuration,
        target_distance_km: parsedDistance,
        target_rpe: parsedRpe,
        status,
        notes: notes.trim() ? notes.trim() : null,
      };

      const res = await onSubmit(payload, initialSession?.id);
      if (!res.ok) {
        setErrorMessage(res.error ?? "No se pudo guardar la sesión.");
        setIsSaving(false);
        return;
      }

      setIsSaving(false);
      onClose();
    } catch {
      setErrorMessage("Ocurrió un error inesperado al guardar la sesión.");
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!initialSession || !onDelete) return;
    setIsDeleting(true);
    setErrorMessage(null);
    try {
      await onDelete(initialSession.id);
      onClose();
    } catch {
      setErrorMessage("No fue posible eliminar la sesión.");
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4 overscroll-contain"
      role="dialog"
      aria-modal="true"
      aria-labelledby="session-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSaving && !isDeleting) {
          onClose();
        }
      }}
    >
      <div className="w-full sm:max-w-lg max-h-[92dvh] overflow-y-auto overscroll-contain rounded-t-2xl sm:rounded-xl border border-border bg-card text-card-foreground">
        {/* Cabecera del Modal */}
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-border bg-card px-5 py-4">
          <div>
            <h2
              id="session-modal-title"
              className="font-display text-base font-semibold tracking-tight text-foreground"
            >
              {isEditing ? "Editar sesión planificada" : "Nueva sesión planificada"}
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Define los objetivos técnicos y la etapa se asignará automáticamente.
            </p>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={onClose}
            disabled={isSaving || isDeleting}
            aria-label="Cerrar ventana"
          >
            <X className="size-4" />
          </Button>
        </div>

        {/* Formulario */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {errorMessage && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-burgundy/30 bg-burgundy/12 p-3 text-xs font-medium text-burgundy"
            >
              <AlertCircle className="size-4 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Disciplina */}
          <div className="space-y-2">
            <Label>Disciplina</Label>
            <div className="grid grid-cols-3 gap-2">
              {DISCIPLINE_LIST.map((key) => {
                const cfg = DISCIPLINE_CONFIG[key];
                const Icon = cfg.icon;
                const selected = discipline === key;

                return (
                  <button
                    key={key}
                    type="button"
                    disabled={isSaving || isDeleting}
                    onClick={() => setDiscipline(key)}
                    className={cn(
                      "min-h-10 flex items-center justify-center gap-1.5 rounded-lg border px-2.5 py-2 text-xs font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      selected
                        ? cfg.badgeClass
                        : "border-border bg-background text-muted-foreground hover:bg-accent hover:text-foreground"
                    )}
                  >
                    <Icon className="size-3.5 shrink-0" />
                    <span className="truncate">{cfg.shortLabel}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Título */}
          <div className="space-y-1.5">
            <Label htmlFor="session-title">Título de la sesión *</Label>
            <Input
              id="session-title"
              placeholder="Ej. Rodaje aeróbico Z2, Gimnasio Push A, Natación técnica..."
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              disabled={isSaving || isDeleting}
              required
            />
          </div>

          {/* Fecha y Hora */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="session-date">Fecha *</Label>
              <Input
                id="session-date"
                type="date"
                value={scheduledDate}
                onChange={(e) => setScheduledDate(e.target.value)}
                disabled={isSaving || isDeleting}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="session-time">Hora (opcional)</Label>
              <Input
                id="session-time"
                type="time"
                value={scheduledTime}
                onChange={(e) => setScheduledTime(e.target.value)}
                disabled={isSaving || isDeleting}
              />
            </div>
          </div>

          {/* Duración, Distancia, RPE */}
          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="session-duration">Duración (min)</Label>
              <Input
                id="session-duration"
                type="number"
                min={0}
                step={1}
                placeholder="60"
                value={durationMin}
                onChange={(e) => setDurationMin(e.target.value)}
                disabled={isSaving || isDeleting}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="session-distance">Distancia (km)</Label>
              <Input
                id="session-distance"
                type="number"
                min={0}
                step={0.1}
                placeholder="10.0"
                value={distanceKm}
                onChange={(e) => setDistanceKm(e.target.value)}
                disabled={isSaving || isDeleting}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="session-rpe">RPE (1–10)</Label>
              <Input
                id="session-rpe"
                type="number"
                min={1}
                max={10}
                step={1}
                placeholder="7"
                value={targetRpe}
                onChange={(e) => setTargetRpe(e.target.value)}
                disabled={isSaving || isDeleting}
              />
            </div>
          </div>

          {/* Estado */}
          <div className="space-y-1.5">
            <Label htmlFor="session-status">Estado</Label>
            <select
              id="session-status"
              value={status}
              onChange={(e) => setStatus(e.target.value as SessionStatus)}
              disabled={isSaving || isDeleting}
              className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {SESSION_STATUS_LIST.map((key) => (
                <option key={key} value={key}>
                  {SESSION_STATUS_CONFIG[key].label}
                </option>
              ))}
            </select>
          </div>

          {/* Notas técnicas */}
          <div className="space-y-1.5">
            <Label htmlFor="session-notes">Notas técnicas</Label>
            <Textarea
              id="session-notes"
              placeholder="Zonas de FC, cadencia, ejercicios clave, hidratación o molestias a vigilar..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              disabled={isSaving || isDeleting}
            />
          </div>

          {/* Botones de acción */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-border">
            {isEditing && onDelete ? (
              <Button
                type="button"
                variant="ghost"
                className="text-destructive hover:text-destructive hover:bg-destructive/10"
                onClick={handleDelete}
                disabled={isSaving || isDeleting}
              >
                {isDeleting ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Trash2 className="size-4" />
                )}
                <span>Eliminar</span>
              </Button>
            ) : (
              <div />
            )}

            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={onClose}
                disabled={isSaving || isDeleting}
              >
                Cancelar
              </Button>
              <Button type="submit" disabled={isSaving || isDeleting}>
                {isSaving ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    <span>Guardando...</span>
                  </>
                ) : (
                  <span>{isEditing ? "Guardar cambios" : "Crear sesión"}</span>
                )}
              </Button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
