"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  CalendarDays,
  FileJson,
  ChevronLeft,
  ChevronRight,
  Plus,
  Flag,
  Sparkles,
  Loader2,
  AlertCircle,
  Columns3,
  Grid3x3,
  CheckCircle2,
  Clock,
} from "lucide-react";
import {
  CALENDAR_FILTER_DISCIPLINES,
  DISCIPLINE_CONFIG,
} from "@/lib/constants";
import {
  addDays,
  addMonths,
  formatShortDateES,
  formatTimeAMPM,
  getMonthGridDays,
  getMonthHeaderLabel,
  getWeekDays,
  getWeekHeaderLabel,
  getWeekdayShort,
  parseISODate,
  toISODate,
  WEEKDAYS_SHORT_ES,
} from "@/lib/date-utils";
import {
  calculateTrainingStreak,
  evaluateDayStatus,
  type StreakSummary,
} from "@/lib/streak-calculator";
import {
  createPlannedSession,
  importPlannedSessionsBatch,
  deletePlannedSession,
  seedDefaultPhases,
  updatePlannedSession,
  updateSessionStatus,
} from "@/app/(app)/calendar/actions";
import { SendWeekToNotionButton } from "@/components/integrations/SendWeekToNotionButton";
import { CalendarDayColumn } from "@/components/calendar/CalendarDayColumn";
import { ImportPlanModal } from "@/components/calendar/ImportPlanModal";
import { SessionCard } from "@/components/calendar/SessionCard";
import { SessionModal } from "@/components/calendar/SessionModal";
import { CompleteWorkoutModal } from "@/components/workout/CompleteWorkoutModal";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { StreakBadge } from "@/components/ui/StreakBadge";
import { cn } from "@/lib/utils";
import type {
  CompletedActivity,
  Discipline,
  PlannedSession,
  PlannedSessionInput,
  SessionStatus,
  TrainingPhase,
} from "@/types/database";

type ViewMode = "week" | "month";

interface CalendarViewProps {
  initialPhases: TrainingPhase[];
  initialSessions: PlannedSession[];
  initialTodayISO: string;
  notionConnected?: boolean;
  initialStreak?: StreakSummary;
  completedActivities?: Array<
    Pick<CompletedActivity, "id" | "activity_date" | "planned_session_id">
  >;
}

function sortSessionsByTime(sessions: PlannedSession[]): PlannedSession[] {
  return [...sessions].sort((a, b) => {
    if (a.scheduled_time && b.scheduled_time) {
      return a.scheduled_time.localeCompare(b.scheduled_time);
    }
    if (a.scheduled_time) return -1;
    if (b.scheduled_time) return 1;
    return a.created_at.localeCompare(b.created_at);
  });
}

export function CalendarView({
  initialPhases,
  initialSessions,
  initialTodayISO,
  notionConnected = false,
  initialStreak,
  completedActivities = [],
}: CalendarViewProps) {
  const router = useRouter();

  const [phases, setPhases] = React.useState<TrainingPhase[]>(initialPhases);
  const [sessions, setSessions] =
    React.useState<PlannedSession[]>(initialSessions);
  const [localActivities, setLocalActivities] = React.useState(
    completedActivities
  );

  const [viewMode, setViewMode] = React.useState<ViewMode>("week");
  const [anchorDate, setAnchorDate] = React.useState<Date>(() =>
    parseISODate(initialTodayISO)
  );
  const [selectedMonthDayISO, setSelectedMonthDayISO] =
    React.useState<string>(initialTodayISO);
  const [disciplineFilter, setDisciplineFilter] = React.useState<
    Discipline | "all"
  >("all");

  // Modal de creación / edición / completar sesión
  const [modalOpen, setModalOpen] = React.useState(false);
  const [importOpen, setImportOpen] = React.useState(false);
  const [editingSession, setEditingSession] =
    React.useState<PlannedSession | null>(null);
  const [completingSession, setCompletingSession] =
    React.useState<PlannedSession | null>(null);
  const [modalDefaultDate, setModalDefaultDate] =
    React.useState<string>(initialTodayISO);

  // Estado de acciones globales
  const [isSeedingPhases, setIsSeedingPhases] = React.useState(false);
  const [feedbackError, setFeedbackError] = React.useState<string | null>(null);

  const weekDays = React.useMemo(() => getWeekDays(anchorDate), [anchorDate]);
  const monthGridDays = React.useMemo(
    () => getMonthGridDays(anchorDate),
    [anchorDate]
  );

  // Fecha de referencia para detectar la etapa activa
  const activePhaseDateISO =
    viewMode === "week" ? toISODate(anchorDate) : selectedMonthDayISO;

  const activePhase = React.useMemo(() => {
    if (phases.length === 0) return null;
    const directMatch = phases.find(
      (p) =>
        p.start_date <= activePhaseDateISO && p.end_date >= activePhaseDateISO
    );
    if (directMatch) return directMatch;

    // En vista semanal, si el día ancla no cae pero algún día de la semana sí, mostrar esa etapa
    if (viewMode === "week") {
      const weekStartISO = toISODate(weekDays[0]);
      const weekEndISO = toISODate(weekDays[6]);
      return (
        phases.find(
          (p) => p.start_date <= weekEndISO && p.end_date >= weekStartISO
        ) ?? null
      );
    }
    return null;
  }, [phases, activePhaseDateISO, viewMode, weekDays]);

  // Filtrado por disciplina
  const filteredSessions = React.useMemo(() => {
    if (disciplineFilter === "all") return sessions;
    return sessions.filter((s) => s.discipline === disciplineFilter);
  }, [sessions, disciplineFilter]);

  // Índice rápido por fecha YYYY-MM-DD
  const sessionsByDate = React.useMemo(() => {
    const map = new Map<string, PlannedSession[]>();
    for (const s of filteredSessions) {
      const list = map.get(s.scheduled_date) ?? [];
      list.push(s);
      map.set(s.scheduled_date, list);
    }
    for (const [dateKey, list] of map.entries()) {
      map.set(dateKey, sortSessionsByTime(list));
    }
    return map;
  }, [filteredSessions]);

  // Resumen de la vista visible (Semana o Mes)
  const visibleSummary = React.useMemo(() => {
    const rangeStart =
      viewMode === "week"
        ? toISODate(weekDays[0])
        : toISODate(
            new Date(anchorDate.getFullYear(), anchorDate.getMonth(), 1, 12)
          );
    const rangeEnd =
      viewMode === "week"
        ? toISODate(weekDays[6])
        : toISODate(
            new Date(anchorDate.getFullYear(), anchorDate.getMonth() + 1, 0, 12)
          );

    const visible = filteredSessions.filter(
      (s) => s.scheduled_date >= rangeStart && s.scheduled_date <= rangeEnd
    );
    const completed = visible.filter((s) => s.status === "completed").length;
    const totalMinutes = visible.reduce(
      (acc, s) => acc + (s.target_duration_min ?? 0),
      0
    );

    return {
      total: visible.length,
      completed,
      totalMinutes,
    };
  }, [filteredSessions, viewMode, weekDays, anchorDate]);

  // Navegación de fechas
  const handlePrev = () => {
    if (viewMode === "week") {
      setAnchorDate((prev) => addDays(prev, -7));
    } else {
      const nextMonth = addMonths(anchorDate, -1);
      setAnchorDate(nextMonth);
      setSelectedMonthDayISO(toISODate(nextMonth));
    }
  };

  const handleNext = () => {
    if (viewMode === "week") {
      setAnchorDate((prev) => addDays(prev, 7));
    } else {
      const nextMonth = addMonths(anchorDate, 1);
      setAnchorDate(nextMonth);
      setSelectedMonthDayISO(toISODate(nextMonth));
    }
  };

  const handleToday = () => {
    const today = parseISODate(initialTodayISO);
    setAnchorDate(today);
    setSelectedMonthDayISO(initialTodayISO);
  };

  const openCreateModal = (dateISO?: string) => {
    setEditingSession(null);
    setModalDefaultDate(
      dateISO ??
        (viewMode === "month" ? selectedMonthDayISO : toISODate(anchorDate))
    );
    setModalOpen(true);
  };

  const openEditModal = (session: PlannedSession) => {
    setEditingSession(session);
    setModalDefaultDate(session.scheduled_date);
    setModalOpen(true);
  };

  // Acciones conectadas a Server Actions
  const handleSeedPhases = async () => {
    setFeedbackError(null);
    setIsSeedingPhases(true);
    try {
      const res = await seedDefaultPhases();
      if (!res.ok) {
        setFeedbackError(res.error);
      } else {
        setPhases(res.data);
        router.refresh();
      }
    } catch {
      setFeedbackError("Ocurrió un error al cargar las etapas del 5150.");
    } finally {
      setIsSeedingPhases(false);
    }
  };

  const handleSaveSession = async (
    data: PlannedSessionInput,
    sessionId?: string
  ): Promise<{ ok: boolean; error?: string }> => {
    setFeedbackError(null);
    if (sessionId) {
      const res = await updatePlannedSession(sessionId, data);
      if (!res.ok) return { ok: false, error: res.error };
      setSessions((prev) =>
        prev.map((item) => (item.id === sessionId ? res.data : item))
      );
      router.refresh();
      return { ok: true };
    } else {
      const res = await createPlannedSession(data);
      if (!res.ok) return { ok: false, error: res.error };
      setSessions((prev) => [...prev, res.data]);
      router.refresh();
      return { ok: true };
    }
  };

  const openCompleteModal = (session: PlannedSession) => {
    setFeedbackError(null);
    setCompletingSession(session);
  };

  const handleQuickStatus = async (id: string, status: SessionStatus) => {
    setFeedbackError(null);
    if (status === "completed") {
      const target = sessions.find((item) => item.id === id);
      if (target) {
        setCompletingSession(target);
        return;
      }
    }
    const res = await updateSessionStatus(id, status);
    if (!res.ok) {
      setFeedbackError(res.error);
      return;
    }
    setSessions((prev) =>
      prev.map((item) => (item.id === id ? res.data : item))
    );
    router.refresh();
  };

  const handleDeleteSession = async (id: string) => {
    setFeedbackError(null);
    const res = await deletePlannedSession(id);
    if (!res.ok) {
      setFeedbackError(res.error);
      return;
    }
    setSessions((prev) => prev.filter((item) => item.id !== id));
    router.refresh();
  };

  const headerDateLabel =
    viewMode === "week"
      ? getWeekHeaderLabel(weekDays)
      : getMonthHeaderLabel(anchorDate);

  const selectedMonthDaySessions =
    sessionsByDate.get(selectedMonthDayISO) ?? [];

  // Racha reactiva sobre las sesiones actuales (y actividades completadas del servidor)
  const streak = React.useMemo(
    () =>
      calculateTrainingStreak({
        plannedSessions: sessions,
        completedActivities: localActivities,
        todayISO: initialTodayISO,
        weekStartISO: toISODate(weekDays[0]),
      }),
    [sessions, localActivities, initialTodayISO, weekDays]
  );

  // Mapa rápido de sesiones totales (sin filtro de disciplina) y actividades por fecha para estado diario
  const allSessionsByDate = React.useMemo(() => {
    const map = new Map<string, PlannedSession[]>();
    for (const s of sessions) {
      const list = map.get(s.scheduled_date) ?? [];
      list.push(s);
      map.set(s.scheduled_date, list);
    }
    return map;
  }, [sessions]);

  const activitiesByDate = React.useMemo(() => {
    const map = new Map<
      string,
      Array<Pick<CompletedActivity, "id" | "activity_date" | "planned_session_id">>
    >();
    for (const a of localActivities) {
      const list = map.get(a.activity_date) ?? [];
      list.push(a);
      map.set(a.activity_date, list);
    }
    return map;
  }, [localActivities]);

  const displayStreak = streak ?? initialStreak;

  return (
    <div className="space-y-5">
      {/* Encabezado principal */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-border pb-4">
        <div className="flex items-center gap-3">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-primary/20 bg-primary/12 text-primary">
            <CalendarDays className="size-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="font-display text-xl sm:text-2xl font-semibold tracking-tight text-foreground">
                Calendario
              </h1>
              {displayStreak && (
                <StreakBadge
                  variant="pill"
                  showRuleNote
                  currentStreak={displayStreak.currentStreak}
                  bestStreak={displayStreak.bestStreak}
                  weeklyPercentage={displayStreak.weeklyPercentage}
                  completedDaysThisWeek={displayStreak.completedDaysThisWeek}
                  scheduledDaysThisWeek={displayStreak.scheduledDaysThisWeek}
                />
              )}
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground">
              Planificado vs. Realizado · 5150 Cartagena
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-start">
          {notionConnected && (
            <SendWeekToNotionButton weekStartISO={toISODate(weekDays[0])} />
          )}
          <Button
            type="button"
            variant="outline"
            onClick={() => setImportOpen(true)}
            className="w-full sm:w-auto"
          >
            <FileJson className="size-4" />
            <span>Importar plan (JSON)</span>
          </Button>
          <Button
            type="button"
            onClick={() => openCreateModal(initialTodayISO)}
            className="w-full sm:w-auto font-semibold"
          >
            <Plus className="size-4" />
            <span>Nueva sesión</span>
          </Button>
        </div>
      </div>

      {/* Mensaje de error global si ocurre */}
      {feedbackError && (
        <div
          role="alert"
          className="flex items-center justify-between gap-2 rounded-xl border border-burgundy/30 bg-burgundy/12 px-4 py-3 text-sm text-burgundy"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="size-4 shrink-0" />
            <span>{feedbackError}</span>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setFeedbackError(null)}
            className="h-7 px-2 text-burgundy hover:text-burgundy"
          >
            Cerrar
          </Button>
        </div>
      )}

      {/* Indicador de Etapa Activa o CTA para cargar las 6 etapas del 5150 */}
      {phases.length === 0 ? (
        <Card className="p-4 border-primary/25 bg-primary/5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                <Sparkles className="size-4" />
              </div>
              <div>
                <h2 className="font-display text-sm font-semibold text-foreground">
                  Aún no has inicializado las 6 etapas del 5150 Cartagena
                </h2>
                <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">
                  Carga la periodización oficial (Nov 2026 – Sep 2027) para que cada sesión planificada se vincule automáticamente a su etapa.
                </p>
              </div>
            </div>
            <Button
              type="button"
              onClick={handleSeedPhases}
              disabled={isSeedingPhases}
              className="shrink-0 font-semibold"
            >
              {isSeedingPhases ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  <span>Cargando etapas…</span>
                </>
              ) : (
                <>
                  <Flag className="size-4" />
                  <span>Cargar etapas del 5150</span>
                </>
              )}
            </Button>
          </div>
        </Card>
      ) : activePhase ? (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between rounded-xl border border-border bg-card px-4 py-3">
          <div className="flex items-start sm:items-center gap-3">
            <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/12 text-primary">
              <Flag className="size-4" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="accent" className="text-[11px] px-2 py-0">
                  Etapa {activePhase.phase_order} de {phases.length}
                </Badge>
                <span className="font-display text-sm font-semibold text-foreground">
                  {activePhase.name}
                </span>
              </div>
              {activePhase.objective && (
                <p className="text-xs text-muted-foreground mt-0.5">
                  {activePhase.objective}
                </p>
              )}
            </div>
          </div>
          <span className="text-xs font-mono text-muted-foreground shrink-0 tabular-nums">
            {formatShortDateES(activePhase.start_date)} –{" "}
            {formatShortDateES(activePhase.end_date)}
          </span>
        </div>
      ) : (
        <div className="flex items-center justify-between rounded-xl border border-border bg-muted/40 px-4 py-2.5 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-2">
            <Flag className="size-3.5" />
            Fuera del calendario de etapas del 5150 (23 nov 2026 – 5 sep 2027)
          </span>
        </div>
      )}

      {/* Barra de controles: Navegación de fechas + Selector de vista + Resumen */}
      <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-3.5">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          {/* Navegación Anterior / Hoy / Siguiente + Rango */}
          <div className="flex flex-wrap items-center justify-between md:justify-start gap-2">
            <div className="flex items-center gap-1">
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="size-10 sm:size-8"
                onClick={handlePrev}
                aria-label={
                  viewMode === "week" ? "Semana anterior" : "Mes anterior"
                }
              >
                <ChevronLeft className="size-4" />
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-10 sm:h-8 px-3 text-xs font-medium"
                onClick={handleToday}
              >
                Hoy
              </Button>
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="size-10 sm:size-8"
                onClick={handleNext}
                aria-label={
                  viewMode === "week" ? "Semana siguiente" : "Mes siguiente"
                }
              >
                <ChevronRight className="size-4" />
              </Button>
            </div>

            <h2 className="font-display text-sm sm:text-base font-semibold tracking-tight text-foreground md:ml-2">
              {headerDateLabel}
            </h2>
          </div>

          {/* Selector de vista (Semanal / Mensual) y métricas rápidas */}
          <div className="flex flex-wrap items-center justify-between md:justify-end gap-3">
            <div className="flex items-center gap-3 text-xs text-muted-foreground tabular-nums">
              <span className="inline-flex items-center gap-1">
                <CheckCircle2 className="size-3.5 text-moss" />
                <strong className="font-semibold text-foreground">
                  {visibleSummary.completed}/{visibleSummary.total}
                </strong>{" "}
                sesiones
              </span>
              {visibleSummary.totalMinutes > 0 && (
                <span className="inline-flex items-center gap-1">
                  <Clock className="size-3.5 text-primary" />
                  <strong className="font-semibold text-foreground">
                    {Math.floor(visibleSummary.totalMinutes / 60)}h{" "}
                    {visibleSummary.totalMinutes % 60}m
                  </strong>
                </span>
              )}
            </div>

            <div
              className="inline-flex rounded-lg border border-border bg-muted/60 p-0.5"
              role="tablist"
              aria-label="Tipo de vista del calendario"
            >
              <button
                type="button"
                role="tab"
                aria-selected={viewMode === "week"}
                onClick={() => setViewMode("week")}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer",
                  viewMode === "week"
                    ? "bg-card text-foreground"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <Columns3 className="size-3.5" />
                <span>Semana</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={viewMode === "month"}
                onClick={() => setViewMode("month")}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer",
                  viewMode === "month"
                    ? "bg-card text-foreground"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <Grid3x3 className="size-3.5" />
                <span>Mes</span>
              </button>
            </div>
          </div>
        </div>

        {/* Filtro rápido por disciplina */}
        <div
          className="flex items-center gap-1.5 overflow-x-auto pb-0.5 pt-2 border-t border-border/70"
          role="group"
          aria-label="Filtrar por disciplina"
        >
          {CALENDAR_FILTER_DISCIPLINES.map((filterItem) => {
            const isActive = disciplineFilter === filterItem.value;
            const disciplineCfg =
              filterItem.value === "all"
                ? null
                : DISCIPLINE_CONFIG[filterItem.value];
            const Icon = disciplineCfg?.icon;

            return (
              <button
                key={filterItem.value}
                type="button"
                onClick={() => setDisciplineFilter(filterItem.value)}
                className={cn(
                  "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors cursor-pointer",
                  isActive
                    ? "border-primary/25 bg-primary/15 text-primary"
                    : "border-border bg-background text-muted-foreground hover:bg-accent hover:text-foreground"
                )}
              >
                {Icon && <Icon className="size-3" />}
                <span>{filterItem.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* VISTA SEMANAL (Lunes a Domingo) */}
      {viewMode === "week" && (
        <div className="space-y-3">
          {weekDays.map((day) => {
            const iso = toISODate(day);
            const daySessions = sessionsByDate.get(iso) ?? [];
            const dayRecord = evaluateDayStatus(
              iso,
              allSessionsByDate.get(iso) ?? [],
              activitiesByDate.get(iso) ?? [],
              initialTodayISO
            );

            return (
              <CalendarDayColumn
                key={iso}
                dateISO={iso}
                todayISO={initialTodayISO}
                dayStatus={dayRecord.status}
                sessions={daySessions}
                onCreateSession={openCreateModal}
                onEditSession={openEditModal}
                onCompleteSession={openCompleteModal}
                onQuickStatus={handleQuickStatus}
                onDeleteSession={handleDeleteSession}
              />
            );
          })}
        </div>
      )}

      {/* VISTA MENSUAL */}
      {viewMode === "month" && (
        <div className="space-y-4">
          <div className="overflow-hidden rounded-xl border border-border bg-card">
            {/* Cabecera Lun - Dom */}
            <div className="grid grid-cols-7 border-b border-border bg-muted/50">
              {WEEKDAYS_SHORT_ES.map((dayName) => (
                <div
                  key={dayName}
                  className="py-2 text-center text-[11px] font-semibold uppercase tracking-wider text-muted-foreground"
                >
                  {dayName}
                </div>
              ))}
            </div>

            {/* Celdas del mes */}
            <div className="grid grid-cols-7 divide-x divide-y divide-border/70">
              {monthGridDays.map((day) => {
                const iso = toISODate(day);
                const isCurrentMonth =
                  day.getMonth() === anchorDate.getMonth();
                const isToday = iso === initialTodayISO;
                const isSelected = iso === selectedMonthDayISO;
                const daySessions = sessionsByDate.get(iso) ?? [];

                return (
                  <div
                    key={iso}
                    onClick={() => setSelectedMonthDayISO(iso)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setSelectedMonthDayISO(iso);
                      }
                    }}
                    className={cn(
                      "min-h-[76px] sm:min-h-[108px] p-1.5 sm:p-2 transition-colors cursor-pointer flex flex-col gap-1",
                      !isCurrentMonth && "bg-muted/30 text-muted-foreground/60",
                      isSelected && "bg-primary/5 ring-1 ring-inset ring-primary/40"
                    )}
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className={cn(
                          "inline-flex size-6 items-center justify-center rounded-full text-xs font-semibold",
                          isToday
                            ? "bg-primary text-primary-foreground"
                            : isCurrentMonth
                            ? "text-foreground"
                            : "text-muted-foreground/60"
                        )}
                      >
                        {day.getDate()}
                      </span>
                      {daySessions.length > 0 && (
                        <span className="text-[11px] font-medium text-muted-foreground sm:hidden">
                          {daySessions.length}
                        </span>
                      )}
                    </div>

                    {/* Indicadores en móvil (puntos de color) */}
                    {daySessions.length > 0 && (
                      <div className="flex flex-wrap gap-1 sm:hidden mt-1">
                        {daySessions.slice(0, 4).map((s) => (
                          <span
                            key={s.id}
                            className={cn(
                              "size-2 rounded-full",
                              DISCIPLINE_CONFIG[s.discipline].dotClass
                            )}
                          />
                        ))}
                      </div>
                    )}

                    {/* Chips en escritorio */}
                    <div className="hidden sm:flex flex-col gap-1 overflow-hidden">
                      {daySessions.slice(0, 3).map((s) => {
                        const cfg = DISCIPLINE_CONFIG[s.discipline];
                        const Icon = cfg.icon;
                        const time = formatTimeAMPM(s.scheduled_time);
                        return (
                          <button
                            key={s.id}
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              openEditModal(s);
                            }}
                            className={cn(
                              "flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-left text-[11px] font-medium truncate transition-opacity hover:opacity-85 cursor-pointer",
                              cfg.chipClass,
                              s.status === "skipped" && "line-through opacity-60"
                            )}
                            title={`${cfg.label}: ${s.title}${time ? ` (${time})` : ""}`}
                          >
                            <Icon className="size-3 shrink-0" />
                            <span className="truncate">{s.title}</span>
                          </button>
                        );
                      })}
                      {daySessions.length > 3 && (
                        <span className="text-[11px] font-medium text-muted-foreground px-1">
                          +{daySessions.length - 3} más
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Detalle del día seleccionado en Vista Mensual */}
          <div className="rounded-xl border border-border bg-card p-4 space-y-3">
            <div className="flex items-center justify-between gap-2 border-b border-border pb-3">
              <div>
                <h3 className="text-sm font-bold text-foreground">
                  {getWeekdayShort(parseISODate(selectedMonthDayISO))},{" "}
                  {formatShortDateES(selectedMonthDayISO)}
                </h3>
                <p className="text-xs text-muted-foreground">
                  {selectedMonthDaySessions.length === 0
                    ? "Sin sesiones planificadas"
                    : `${selectedMonthDaySessions.length} ${
                        selectedMonthDaySessions.length === 1
                          ? "sesión planificada"
                          : "sesiones planificadas"
                      }`}
                </p>
              </div>
              <Button
                type="button"
                size="sm"
                onClick={() => openCreateModal(selectedMonthDayISO)}
              >
                <Plus className="size-3.5" />
                <span>Añadir sesión</span>
              </Button>
            </div>

            {selectedMonthDaySessions.length === 0 ? (
              <p className="text-xs text-muted-foreground py-2">
                Toca &quot;Añadir sesión&quot; para planificar un entrenamiento en esta fecha.
              </p>
            ) : (
              <div className="grid gap-3 lg:grid-cols-2">
                {selectedMonthDaySessions.map((session) => (
                  <SessionCard
                    key={session.id}
                    session={session}
                    onEdit={openEditModal}
                    onComplete={openCompleteModal}
                    onQuickStatus={handleQuickStatus}
                    onDelete={handleDeleteSession}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Modal / Drawer de Crear y Editar Sesión */}
      {importOpen && (
        <ImportPlanModal
          existingSessions={sessions}
          onClose={() => setImportOpen(false)}
          onConfirm={async (chosen) => {
            const res = await importPlannedSessionsBatch(chosen);
            if (!res.ok) return { ok: false, error: res.error };
            setSessions((prev) => [...prev, ...res.data]);
            router.refresh();
            return { ok: true };
          }}
        />
      )}

      {modalOpen && (
        <SessionModal
          key={editingSession?.id ?? `new-${modalDefaultDate}`}
          open={modalOpen}
          onClose={() => setModalOpen(false)}
          initialSession={editingSession}
          defaultDate={modalDefaultDate}
          onSubmit={handleSaveSession}
          onDelete={handleDeleteSession}
        />
      )}

      {/* Modal de registro real en completed_activities al marcar sesión como completada */}
      {completingSession && (
        <CompleteWorkoutModal
          key={completingSession.id}
          session={completingSession}
          onClose={() => setCompletingSession(null)}
          onCompleted={(createdActivity) => {
            setSessions((prev) =>
              prev.map((item) =>
                item.id === completingSession.id
                  ? { ...item, status: "completed" }
                  : item
              )
            );
            if (createdActivity) {
              setLocalActivities((prev) => [
                {
                  id: createdActivity.id,
                  activity_date: createdActivity.activity_date,
                  planned_session_id: createdActivity.planned_session_id,
                },
                ...prev,
              ]);
            }
          }}
        />
      )}
    </div>
  );
}
