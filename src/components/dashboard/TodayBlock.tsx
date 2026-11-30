"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Calendar,
  CalendarOff,
  CheckCircle2,
  Clock,
  Loader2,
  Play,
  XCircle,
} from "lucide-react";
import { DISCIPLINE_CONFIG } from "@/lib/constants";
import {
  formatShortDateES,
  formatTimeAMPM,
  getWeekdayFull,
  parseISODate,
} from "@/lib/date-utils";
import { updateSessionStatus } from "@/app/(app)/calendar/actions";
import { Button, buttonVariants } from "@/components/ui/button";
import { CompleteWorkoutModal } from "@/components/workout/CompleteWorkoutModal";
import { cn } from "@/lib/utils";
import type {
  DailyWellness,
  Discipline,
  PlannedSession,
  SessionStatus,
} from "@/types/database";

interface TodayBlockProps {
  todaySessions: PlannedSession[];
  tomorrowSessions: PlannedSession[];
  tomorrowISO: string;
  latestWellness: DailyWellness | null;
  todayISO: string;
}

interface SubBlock {
  tag: string;
  metric: string;
  title: string;
  detail: string;
}

function protocolHrefForDiscipline(discipline: Discipline): string {
  if (
    discipline === "gym" ||
    discipline === "rest" ||
    discipline === "study"
  ) {
    return "/calendar";
  }
  return "/endurance";
}

/**
 * Extrae una cuadrícula 2x2 de sub-bloques desde `notes` o genera bloques técnicos
 * coherentes con la disciplina y objetivos de la sesión.
 */
function buildSessionSubBlocks(session: PlannedSession): SubBlock[] {
  const rawLines = (session.notes ?? "")
    .split(/\n|;|•|\|/)
    .map((l) => l.trim())
    .filter((l) => l.length > 2);

  if (rawLines.length >= 4) {
    const tags = ["BLOQUE 01", "BLOQUE 02", "BLOQUE 03", "PREHAB"];
    return tags.map((tag, idx) => {
      const line = rawLines[idx];
      const colonIdx = line.indexOf(":");
      const title =
        colonIdx > 0 && colonIdx < 36 ? line.slice(0, colonIdx).trim() : line;
      const detail =
        colonIdx > 0 && colonIdx < 36
          ? line.slice(colonIdx + 1).trim()
          : session.target_rpe
            ? `RPE objetivo ${session.target_rpe}/10`
            : "Ejecución técnica controlada";
      return {
        tag,
        metric: idx === 3 ? "Estabilidad" : `${idx + 1}/4`,
        title: title.slice(0, 42),
        detail: detail.slice(0, 56),
      };
    });
  }

  const dur = session.target_duration_min ?? 60;
  const rpeText = session.target_rpe ? `RPE ${session.target_rpe}/10` : "Z2 Base";

  if (session.discipline === "gym") {
    return [
      {
        tag: "BLOQUE 01",
        metric: "12 min",
        title: "Activación & Movilidad",
        detail: "Control escapular y estabilidad articular",
      },
      {
        tag: "BLOQUE 02",
        metric: "4 x 6",
        title: "Fuerza Principal",
        detail: `${rpeText} · Tempo controlado`,
      },
      {
        tag: "BLOQUE 03",
        metric: "3 x 10",
        title: "Accesorios Unilaterales",
        detail: "Tensión constante y simetría",
      },
      {
        tag: "PREHAB",
        metric: "3 x 15",
        title: "Tobillo & Core 5150",
        detail: "Prevención de sobrecarga",
      },
    ];
  }

  if (session.discipline === "bike") {
    const dist = session.target_distance_km
      ? `${Number(session.target_distance_km)} km`
      : `${Math.round(dur * 0.55)} km`;
    return [
      {
        tag: "BLOQUE 01",
        metric: "15 min",
        title: "Calentamiento Progresivo",
        detail: "Cadencia ágil 90+ rpm en Z1-Z2",
      },
      {
        tag: "BLOQUE 02",
        metric: `${Math.max(20, dur - 25)} min`,
        title: `Set Principal (${dist})`,
        detail: `${rpeText} · Posición aero sostenida`,
      },
      {
        tag: "BLOQUE 03",
        metric: "88–92 rpm",
        title: "Control de Cadencia",
        detail: "Eficiencia neuromuscular en llano",
      },
      {
        tag: "BLOQUE 04",
        metric: "10 min",
        title: "Vuelta a la Calma",
        detail: "Soltura muscular e hidratación",
      },
    ];
  }

  if (session.discipline === "run") {
    const dist = session.target_distance_km
      ? `${Number(session.target_distance_km)} km`
      : `${Math.round((dur / 5.5) * 10) / 10} km`;
    return [
      {
        tag: "BLOQUE 01",
        metric: "10 min",
        title: "Movilidad & Técnica",
        detail: "Activación de tobillo y tríceps sural",
      },
      {
        tag: "BLOQUE 02",
        metric: dist,
        title: "Bloque Aeróbico / Umbral",
        detail: `${rpeText} · Zancada reactiva`,
      },
      {
        tag: "BLOQUE 03",
        metric: "176+ spm",
        title: "Cadencia & Postura",
        detail: "Oscilación vertical controlada",
      },
      {
        tag: "PREHAB",
        metric: "10 min",
        title: "Descarga & Estiramiento",
        detail: "Sóleo, gemelo y fascia plantar",
      },
    ];
  }

  if (session.discipline === "swim") {
    const meters = session.target_distance_km
      ? `${Math.round(Number(session.target_distance_km) * 1000)} m`
      : "1500 m";
    return [
      {
        tag: "BLOQUE 01",
        metric: "300 m",
        title: "Calentamiento & Sensaciones",
        detail: "Respiración bilateral y deslizamiento",
      },
      {
        tag: "BLOQUE 02",
        metric: "400 m",
        title: "Técnica de Agarre",
        detail: "Codo alto y rotación de hombros",
      },
      {
        tag: "BLOQUE 03",
        metric: meters,
        title: "Serie Principal",
        detail: `${rpeText} · Ritmo constante CSS`,
      },
      {
        tag: "PREHAB",
        metric: "200 m",
        title: "Afloje & Escápula",
        detail: "Movilidad glenohumeral post-agua",
      },
    ];
  }

  return [
    {
      tag: "BLOQUE 01",
      metric: `${Math.round(dur * 0.2)} min`,
      title: "Activación Inicial",
      detail: "Entrada en calor progresiva",
    },
    {
      tag: "BLOQUE 02",
      metric: `${Math.round(dur * 0.5)} min`,
      title: "Bloque Central",
      detail: `${rpeText} · Carga principal`,
    },
    {
      tag: "BLOQUE 03",
      metric: `${Math.round(dur * 0.2)} min`,
      title: "Transición / Técnica",
      detail: "Control de ritmo y eficiencia",
    },
    {
      tag: "PREHAB",
      metric: `${Math.round(dur * 0.1)} min`,
      title: "Vuelta a la Calma",
      detail: "Regeneración y movilidad",
    },
  ];
}

export function TodayBlock({
  todaySessions,
  tomorrowSessions,
  tomorrowISO,
}: TodayBlockProps) {
  const router = useRouter();
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [modalSession, setModalSession] =
    React.useState<PlannedSession | null>(null);
  const [selectedIdx, setSelectedIdx] = React.useState(0);

  const handleStatus = async (id: string, status: SessionStatus) => {
    setBusyId(id);
    setError(null);
    try {
      const res = await updateSessionStatus(id, status);
      if (!res.ok) setError(res.error);
      else router.refresh();
    } finally {
      setBusyId(null);
    }
  };

  const handleQuickComplete = (session: PlannedSession) => {
    if (session.discipline === "rest" || session.discipline === "study") {
      void handleStatus(session.id, "completed");
      return;
    }
    setModalSession(session);
  };

  const safeIdx = Math.min(selectedIdx, Math.max(0, todaySessions.length - 1));
  const primarySession = todaySessions[safeIdx] ?? null;

  const tomorrowDate = parseISODate(tomorrowISO);
  const tomorrowLabel = `${getWeekdayFull(tomorrowDate)}, ${formatShortDateES(tomorrowISO)}`;
  const tomorrowTotalMin = tomorrowSessions.reduce(
    (acc, s) => acc + (s.target_duration_min ?? 0),
    0
  );
  const tomorrowEstLoad = tomorrowSessions.reduce(
    (acc, s) => acc + (s.target_duration_min ?? 45) * (s.target_rpe ?? 6),
    0
  );
  const tomorrowHeadline =
    tomorrowSessions.length === 0
      ? "Descanso & Regeneración"
      : tomorrowSessions.map((s) => s.title).join(" & ");

  return (
    <>
      <div
        id="sesion-hoy"
        className="grid gap-5 lg:grid-cols-12 items-stretch scroll-mt-20"
      >
        {/* Columna izquierda (65% -> 8 cols): Sesión Principal */}
        <section className="lg:col-span-8 rounded-2xl border border-white/5 bg-[#13161d] p-5 sm:p-7 flex flex-col justify-between space-y-6">
          <div className="space-y-5">
            {/* Selector si hay múltiples sesiones hoy */}
            {todaySessions.length > 1 && (
              <div className="flex flex-wrap items-center gap-2 pb-1 border-b border-white/5">
                <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#8f96a3] mr-1">
                  Sesiones hoy ({todaySessions.length}):
                </span>
                {todaySessions.map((s, idx) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setSelectedIdx(idx)}
                    className={cn(
                      "rounded-full px-3 py-1 text-xs font-medium transition-colors border",
                      idx === safeIdx
                        ? "border-[#c7b59d]/40 bg-[#c7b59d]/15 text-[#c7b59d]"
                        : "border-white/5 bg-[#181c24] text-[#8f96a3] hover:text-[#e6e7ee]"
                    )}
                  >
                    {DISCIPLINE_CONFIG[s.discipline].shortLabel} · {s.title}
                  </button>
                ))}
              </div>
            )}

            {error && (
              <p role="alert" className="text-xs text-[#e57373]">
                {error}
              </p>
            )}

            {!primarySession ? (
              <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-white/10 bg-[#181c24]/50 px-6 py-12 text-center">
                <CalendarOff className="size-7 text-[#8f96a3]" />
                <div className="space-y-1">
                  <p className="font-display text-lg font-semibold text-[#e6e7ee]">
                    Día de descanso / sin sesiones programadas
                  </p>
                  <p className="text-xs text-[#8f96a3]">
                    Planifica tu próxima sesión o registra una actividad libre.
                  </p>
                </div>
                <Link
                  href="/calendar"
                  className={cn(
                    buttonVariants({ size: "sm" }),
                    "mt-2 bg-[#c7b59d] text-[#0c0e13] hover:bg-[#d5c5af]"
                  )}
                >
                  Ir al calendario
                  <ArrowRight className="size-3.5" />
                </Link>
              </div>
            ) : (
              (() => {
                const cfg = DISCIPLINE_CONFIG[primarySession.discipline];
                const timeLabel = formatTimeAMPM(primarySession.scheduled_time);
                const isCompleted = primarySession.status === "completed";
                const isSkipped = primarySession.status === "skipped";
                const subBlocks = buildSessionSubBlocks(primarySession);

                return (
                  <>
                    {/* Top badges + Hora/Duración */}
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1.5 rounded-md border border-white/5 bg-[#181c24] px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#c7b59d]">
                          <span className="size-1.5 rounded-full bg-[#c7b59d]" />
                          SESIÓN DE HOY · {cfg.shortLabel.toUpperCase()}
                        </span>

                        <span
                          className={cn(
                            "inline-flex items-center rounded-md border px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.14em]",
                            isCompleted
                              ? "border-[#7fa088]/30 bg-[#7fa088]/10 text-[#7fa088]"
                              : isSkipped
                                ? "border-white/10 bg-[#181c24] text-[#8f96a3]"
                                : "border-white/10 bg-[#181c24] text-[#8f96a3]"
                          )}
                        >
                          {isCompleted
                            ? "COMPLETADA"
                            : isSkipped
                              ? "OMITIDA"
                              : "PENDIENTE DE COMPLETAR"}
                        </span>
                      </div>

                      <div className="flex items-center gap-3 font-mono text-xs text-[#8f96a3] tabular-nums">
                        <span className="inline-flex items-center gap-1.5">
                          <Clock className="size-3.5 text-[#c7b59d]" />
                          {timeLabel ?? "Flexible"}
                          {primarySession.target_duration_min != null &&
                            ` · ${primarySession.target_duration_min} min`}
                        </span>
                        <span className="hidden sm:inline text-white/15">|</span>
                        <span className="hidden sm:inline">
                          4 Bloques de Trabajo
                        </span>
                      </div>
                    </div>

                    {/* Título grande y descripción breve */}
                    <div className="space-y-2">
                      <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#e6e7ee]">
                        {primarySession.title}
                      </h2>
                      <p className="max-w-2xl text-sm leading-relaxed text-[#8f96a3]">
                        {primarySession.notes
                          ? primarySession.notes
                          : `Protocolo estructurado de ${cfg.label.toLowerCase()} orientado a la adaptación progresiva rumbo a Cartagena 5150.`}
                      </p>
                    </div>

                    {/* Cuadrícula 2x2 de sub-bloques internos */}
                    <div className="grid gap-3 sm:grid-cols-2">
                      {subBlocks.map((block) => (
                        <div
                          key={block.tag}
                          className="rounded-xl border border-white/5 bg-[#181c24] p-4 transition-colors hover:border-white/10"
                        >
                          <div className="flex items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-[0.16em]">
                            <span className="text-[#c7b59d] font-semibold">
                              {block.tag}
                            </span>
                            <span className="text-[#8f96a3] tabular-nums">
                              {block.metric}
                            </span>
                          </div>
                          <p className="mt-2 font-display text-sm font-semibold text-[#e6e7ee] truncate">
                            {block.title}
                          </p>
                          <p className="mt-1 text-xs text-[#8f96a3] truncate">
                            {block.detail}
                          </p>
                        </div>
                      ))}
                    </div>
                  </>
                );
              })()
            )}
          </div>

          {/* Botones de acción abajo */}
          {primarySession && (
            <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-white/5">
              {primarySession.status !== "completed" ? (
                <Button
                  type="button"
                  disabled={busyId === primarySession.id}
                  onClick={() => handleQuickComplete(primarySession)}
                  className="flex-1 min-w-[220px] h-11 rounded-xl bg-[#c7b59d] text-[#0c0e13] font-mono text-xs font-bold uppercase tracking-[0.12em] hover:bg-[#d6c6b0] shadow-none"
                >
                  {busyId === primarySession.id ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <Play className="size-3.5 fill-current" />
                  )}
                  <span>
                    {primarySession.discipline === "rest"
                      ? "CONFIRMAR DESCANSO"
                      : primarySession.discipline === "study"
                        ? "CONFIRMAR ESTUDIO"
                        : "INICIAR / COMPLETAR SESIÓN"}
                  </span>
                </Button>
              ) : (
                <div className="flex flex-1 items-center gap-2 rounded-xl border border-[#7fa088]/25 bg-[#7fa088]/10 px-4 h-11 text-xs font-mono font-semibold uppercase tracking-[0.12em] text-[#7fa088]">
                  <CheckCircle2 className="size-4" />
                  <span>SESIÓN COMPLETADA</span>
                </div>
              )}

              <Link
                href={protocolHrefForDiscipline(primarySession.discipline)}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-white/10 bg-[#181c24] px-5 font-mono text-xs font-semibold uppercase tracking-[0.12em] text-[#e6e7ee] transition-colors hover:border-[#c7b59d]/40 hover:text-[#c7b59d]"
              >
                <span>VER PROTOCOLO COMPLETO</span>
                <ArrowRight className="size-3.5" />
              </Link>

              {primarySession.status !== "completed" &&
                primarySession.status !== "skipped" && (
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="size-11 rounded-xl border border-white/5 bg-[#181c24] text-[#8f96a3] hover:text-[#e57373]"
                    disabled={busyId === primarySession.id}
                    onClick={() =>
                      void handleStatus(primarySession.id, "skipped")
                    }
                    aria-label="Marcar sesión como omitida"
                    title="Omitir sesión"
                  >
                    <XCircle className="size-4" />
                  </Button>
                )}
            </div>
          )}
        </section>

        {/* Columna derecha (35% -> 4 cols): Día Siguiente */}
        <aside className="lg:col-span-4 rounded-2xl border border-white/5 bg-[#13161d] p-5 sm:p-6 flex flex-col justify-between space-y-5">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-[#c7b59d]">
                <Calendar className="size-3.5" />
                DÍA SIGUIENTE
              </span>
              <span className="font-mono text-[11px] text-[#8f96a3] tabular-nums">
                {tomorrowLabel}
              </span>
            </div>

            <div className="space-y-1.5">
              <h3 className="font-display text-lg font-semibold tracking-tight text-[#e6e7ee] line-clamp-2">
                {tomorrowHeadline}
              </h3>
              <p className="text-xs leading-relaxed text-[#8f96a3]">
                {tomorrowSessions.length > 0
                  ? `${tomorrowSessions.length} ${
                      tomorrowSessions.length === 1
                        ? "sesión programada"
                        : "sesiones programadas"
                    } para continuar la progresión semanal.`
                  : "Jornada sin sesiones cargadas. Ideal para recuperación activa o planificación."}
              </p>
            </div>

            {/* Lista de tarjetas internas por sesión de mañana */}
            <div className="space-y-2.5">
              {tomorrowSessions.length === 0 ? (
                <div className="rounded-xl border border-dashed border-white/10 bg-[#181c24]/60 p-4 text-center text-xs text-[#8f96a3]">
                  Sin sesiones programadas para mañana.
                </div>
              ) : (
                tomorrowSessions.map((s) => {
                  const cfg = DISCIPLINE_CONFIG[s.discipline];
                  const Icon = cfg.icon;
                  const time = formatTimeAMPM(s.scheduled_time);
                  return (
                    <div
                      key={s.id}
                      className="rounded-xl border border-white/5 bg-[#181c24] p-3.5 space-y-2 transition-colors hover:border-white/10"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#c7b59d]">
                          <Icon className="size-3" />
                          {cfg.shortLabel}
                        </span>
                        <span className="font-mono text-[11px] text-[#8f96a3] tabular-nums">
                          {time ?? "Programada"}
                        </span>
                      </div>

                      <p className="font-display text-sm font-semibold text-[#e6e7ee] truncate">
                        {s.title}
                      </p>

                      <div className="flex items-center justify-between text-[11px] font-mono text-[#8f96a3] tabular-nums">
                        <span>
                          {s.target_duration_min != null
                            ? `${s.target_duration_min} min`
                            : "Duración libre"}
                        </span>
                        {s.target_rpe != null && (
                          <span>RPE {s.target_rpe}/10</span>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Resumen inferior de duración y carga estimada */}
          <div className="space-y-3 border-t border-white/5 pt-4">
            <div className="flex items-center justify-between text-xs">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#8f96a3]">
                  DURACIÓN TOTAL
                </p>
                <p className="font-display text-base font-semibold text-[#e6e7ee] tabular-nums">
                  {tomorrowTotalMin > 0 ? `${tomorrowTotalMin} min` : "—"}
                </p>
              </div>
              <div className="text-right">
                <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#8f96a3]">
                  CARGA ESTIMADA
                </p>
                <p className="font-display text-base font-semibold text-[#c7b59d] tabular-nums">
                  {tomorrowEstLoad > 0 ? `~${tomorrowEstLoad} sRPE` : "0 sRPE"}
                </p>
              </div>
            </div>

            <Link
              href="/calendar"
              className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-white/5 bg-[#181c24] py-2.5 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[#8f96a3] transition-colors hover:border-[#c7b59d]/30 hover:text-[#e6e7ee]"
            >
              <span>Ver agenda completa</span>
              <ArrowRight className="size-3" />
            </Link>
          </div>
        </aside>
      </div>

      {/* Modal montado condicionalmente con key={modalSession.id} */}
      {modalSession && (
        <CompleteWorkoutModal
          key={modalSession.id}
          session={modalSession}
          onClose={() => setModalSession(null)}
        />
      )}
    </>
  );
}
