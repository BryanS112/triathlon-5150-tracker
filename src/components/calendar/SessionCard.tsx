"use client";

import * as React from "react";
import {
  Clock,
  Route,
  Gauge,
  Pencil,
  Trash2,
  Check,
  X,
  Loader2,
} from "lucide-react";
import {
  DISCIPLINE_CONFIG,
  SESSION_STATUS_CONFIG,
} from "@/lib/constants";
import { formatTimeAMPM } from "@/lib/date-utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { PlannedSession, SessionStatus } from "@/types/database";

const QUICK_STATUS_OPTIONS: SessionStatus[] = [
  "completed",
  "partial",
  "skipped",
  "rescheduled",
];

interface SessionCardProps {
  session: PlannedSession;
  onEdit: (session: PlannedSession) => void;
  onQuickStatus: (id: string, status: SessionStatus) => Promise<void>;
  onComplete?: (session: PlannedSession) => void;
  onDelete: (id: string) => Promise<void>;
  isBusy?: boolean;
}

export function SessionCard({
  session,
  onEdit,
  onQuickStatus,
  onComplete,
  onDelete,
  isBusy = false,
}: SessionCardProps) {
  const [confirmingDelete, setConfirmingDelete] = React.useState(false);
  const [pendingAction, setPendingAction] = React.useState<string | null>(null);

  const discipline = DISCIPLINE_CONFIG[session.discipline];
  const status = SESSION_STATUS_CONFIG[session.status];
  const DisciplineIcon = discipline.icon;
  const StatusIcon = status.icon;
  const formattedTime = formatTimeAMPM(session.scheduled_time);

  const handleStatusClick = async (nextStatus: SessionStatus) => {
    // Si hace clic en el estado que ya está activo, vuelve a "planned"
    const targetStatus: SessionStatus =
      session.status === nextStatus ? "planned" : nextStatus;

    if (targetStatus === "completed" && onComplete) {
      onComplete(session);
      return;
    }

    setPendingAction(targetStatus);
    try {
      await onQuickStatus(session.id, targetStatus);
    } finally {
      setPendingAction(null);
    }
  };

  const handleDeleteConfirm = async () => {
    setPendingAction("delete");
    try {
      await onDelete(session.id);
    } finally {
      setPendingAction(null);
      setConfirmingDelete(false);
    }
  };

  const disabled = isBusy || pendingAction !== null;

  return (
    <article
      className={cn(
        "group relative rounded-xl border border-border bg-card p-3.5 transition-colors hover:border-primary/25",
        session.status === "skipped" && "opacity-75",
        disabled && "pointer-events-none opacity-70"
      )}
    >
      {/* Fila superior: Disciplina, Hora y Estado */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge
            variant="outline"
            className={cn(
              "gap-1 font-medium px-2 py-0.5 text-[11px]",
              discipline.badgeClass
            )}
          >
            <DisciplineIcon className="size-3" />
            <span>{discipline.shortLabel}</span>
          </Badge>
          {formattedTime && (
            <span className="inline-flex items-center gap-1 rounded-md bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground tabular-nums">
              <Clock className="size-3" />
              {formattedTime}
            </span>
          )}
        </div>

        <Badge
          variant="outline"
          className={cn(
            "gap-1 font-medium px-2 py-0.5 text-[11px]",
            status.badgeClass
          )}
        >
          <StatusIcon className="size-3" />
          <span>{status.label}</span>
        </Badge>
      </div>

      {/* Título */}
      <h3
        className={cn(
          "font-display text-sm font-semibold text-foreground leading-snug",
          session.status === "skipped" && "line-through text-muted-foreground"
        )}
      >
        {session.title}
      </h3>

      {/* Métricas objetivo */}
      {(session.target_duration_min !== null ||
        session.target_distance_km !== null ||
        session.target_rpe !== null) && (
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground tabular-nums">
          {session.target_duration_min !== null && (
            <span className="inline-flex items-center gap-1">
              <Clock className="size-3.5 text-muted-foreground/80" />
              <strong className="font-medium text-foreground">
                {session.target_duration_min}
              </strong>{" "}
              min
            </span>
          )}
          {session.target_distance_km !== null && (
            <span className="inline-flex items-center gap-1">
              <Route className="size-3.5 text-muted-foreground/80" />
              <strong className="font-medium text-foreground">
                {Number(session.target_distance_km).toFixed(2)}
              </strong>{" "}
              km
            </span>
          )}
          {session.target_rpe !== null && (
            <span className="inline-flex items-center gap-1">
              <Gauge className="size-3.5 text-muted-foreground/80" />
              RPE{" "}
              <strong className="font-medium text-foreground">
                {session.target_rpe}/10
              </strong>
            </span>
          )}
        </div>
      )}

      {/* Notas técnicas breves */}
      {session.notes && (
        <p className="mt-2 text-xs text-muted-foreground line-clamp-2 leading-relaxed">
          {session.notes}
        </p>
      )}

      {/* Barra inferior: Acciones rápidas de estado + Editar / Eliminar */}
      <div className="mt-3 pt-2.5 border-t border-border/70 flex flex-wrap items-center justify-between gap-2">
        <div
          className="flex flex-wrap items-center gap-1"
          role="group"
          aria-label="Cambiar estado rápido"
        >
          {QUICK_STATUS_OPTIONS.map((statusKey) => {
            const cfg = SESSION_STATUS_CONFIG[statusKey];
            const Icon = cfg.icon;
            const isActive = session.status === statusKey;
            const isLoadingThis = pendingAction === statusKey;

            return (
              <button
                key={statusKey}
                type="button"
                disabled={disabled}
                onClick={() => handleStatusClick(statusKey)}
                title={
                  isActive
                    ? `Volver a Planificado`
                    : `Marcar como ${cfg.actionLabel}`
                }
                className={cn(
                  "inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer",
                  isActive
                    ? cfg.badgeClass
                    : "border-transparent bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground"
                )}
              >
                {isLoadingThis ? (
                  <Loader2 className="size-3 animate-spin" />
                ) : (
                  <Icon className="size-3" />
                )}
                <span className="hidden sm:inline">{cfg.actionLabel}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1">
          {confirmingDelete ? (
            <div className="flex items-center gap-1 rounded-md bg-destructive/10 px-1.5 py-0.5">
              <span className="text-[11px] font-medium text-destructive px-1">
                ¿Eliminar?
              </span>
              <Button
                type="button"
                variant="destructive"
                size="icon"
                className="size-6"
                onClick={handleDeleteConfirm}
                disabled={disabled}
                aria-label="Confirmar eliminación"
              >
                {pendingAction === "delete" ? (
                  <Loader2 className="size-3 animate-spin" />
                ) : (
                  <Check className="size-3" />
                )}
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-6"
                onClick={() => setConfirmingDelete(false)}
                disabled={disabled}
                aria-label="Cancelar eliminación"
              >
                <X className="size-3" />
              </Button>
            </div>
          ) : (
            <>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-7 text-muted-foreground hover:text-foreground"
                onClick={() => onEdit(session)}
                disabled={disabled}
                aria-label="Editar sesión"
                title="Editar sesión"
              >
                <Pencil className="size-3.5" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-7 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                onClick={() => setConfirmingDelete(true)}
                disabled={disabled}
                aria-label="Eliminar sesión"
                title="Eliminar sesión"
              >
                <Trash2 className="size-3.5" />
              </Button>
            </>
          )}
        </div>
      </div>
    </article>
  );
}
