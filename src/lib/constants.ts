import {
  Footprints,
  Bike,
  Waves,
  Dumbbell,
  Flame,
  Moon,
  CalendarClock,
  CheckCircle2,
  CircleDot,
  XCircle,
  CalendarSync,
  type LucideIcon,
} from "lucide-react";
import type { Discipline, SessionStatus } from "@/types/database";

export interface DisciplineVisualConfig {
  key: Discipline;
  label: string;
  shortLabel: string;
  icon: LucideIcon;
  badgeClass: string;
  dotClass: string;
  chipClass: string;
  accentBarClass: string;
}

export const DISCIPLINE_CONFIG: Record<Discipline, DisciplineVisualConfig> = {
  run: {
    key: "run",
    label: "Carrera",
    shortLabel: "Carrera",
    icon: Footprints,
    badgeClass:
      "border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
    dotClass: "bg-emerald-500",
    chipClass:
      "bg-emerald-500/12 text-emerald-800 dark:text-emerald-300 border-emerald-500/25",
    accentBarClass: "bg-emerald-500",
  },
  bike: {
    key: "bike",
    label: "Ciclismo",
    shortLabel: "Ciclismo",
    icon: Bike,
    badgeClass:
      "border-amber-500/25 bg-amber-500/10 text-amber-700 dark:text-amber-400",
    dotClass: "bg-amber-500",
    chipClass:
      "bg-amber-500/12 text-amber-800 dark:text-amber-300 border-amber-500/25",
    accentBarClass: "bg-amber-500",
  },
  swim: {
    key: "swim",
    label: "Natación",
    shortLabel: "Natación",
    icon: Waves,
    badgeClass:
      "border-sky-500/25 bg-sky-500/10 text-sky-700 dark:text-sky-400",
    dotClass: "bg-sky-500",
    chipClass:
      "bg-sky-500/12 text-sky-800 dark:text-sky-300 border-sky-500/25",
    accentBarClass: "bg-sky-500",
  },
  gym: {
    key: "gym",
    label: "Gimnasio",
    shortLabel: "Gimnasio",
    icon: Dumbbell,
    badgeClass:
      "border-rose-500/25 bg-rose-500/10 text-rose-700 dark:text-rose-400",
    dotClass: "bg-rose-500",
    chipClass:
      "bg-rose-500/12 text-rose-800 dark:text-rose-300 border-rose-500/25",
    accentBarClass: "bg-rose-500",
  },
  brick: {
    key: "brick",
    label: "Brick / Combinado",
    shortLabel: "Brick",
    icon: Flame,
    badgeClass:
      "border-orange-500/25 bg-orange-500/10 text-orange-700 dark:text-orange-400",
    dotClass: "bg-orange-500",
    chipClass:
      "bg-orange-500/12 text-orange-800 dark:text-orange-300 border-orange-500/25",
    accentBarClass: "bg-orange-500",
  },
  rest: {
    key: "rest",
    label: "Descanso",
    shortLabel: "Descanso",
    icon: Moon,
    badgeClass:
      "border-slate-400/30 bg-slate-500/10 text-slate-700 dark:text-slate-300",
    dotClass: "bg-slate-400",
    chipClass:
      "bg-slate-500/12 text-slate-700 dark:text-slate-300 border-slate-500/25",
    accentBarClass: "bg-slate-400",
  },
};

export const DISCIPLINE_LIST: Discipline[] = [
  "run",
  "bike",
  "swim",
  "gym",
  "brick",
  "rest",
];

export const CALENDAR_FILTER_DISCIPLINES: Array<{
  value: Discipline | "all";
  label: string;
}> = [
  { value: "all", label: "Todas" },
  { value: "run", label: "Carrera" },
  { value: "bike", label: "Ciclismo" },
  { value: "swim", label: "Natación" },
  { value: "gym", label: "Gimnasio" },
  { value: "brick", label: "Brick" },
];

export interface SessionStatusVisualConfig {
  key: SessionStatus;
  label: string;
  actionLabel: string;
  icon: LucideIcon;
  badgeClass: string;
}

export const SESSION_STATUS_CONFIG: Record<
  SessionStatus,
  SessionStatusVisualConfig
> = {
  planned: {
    key: "planned",
    label: "Planificado",
    actionLabel: "Planificada",
    icon: CalendarClock,
    badgeClass:
      "border-border bg-secondary text-secondary-foreground",
  },
  completed: {
    key: "completed",
    label: "Completado",
    actionLabel: "Completada",
    icon: CheckCircle2,
    badgeClass:
      "border-emerald-500/30 bg-emerald-500/15 text-emerald-700 dark:text-emerald-400",
  },
  partial: {
    key: "partial",
    label: "Parcial",
    actionLabel: "Parcial",
    icon: CircleDot,
    badgeClass:
      "border-amber-500/30 bg-amber-500/15 text-amber-700 dark:text-amber-400",
  },
  skipped: {
    key: "skipped",
    label: "Omitido",
    actionLabel: "Omitida",
    icon: XCircle,
    badgeClass:
      "border-destructive/30 bg-destructive/12 text-destructive",
  },
  rescheduled: {
    key: "rescheduled",
    label: "Reprogramado",
    actionLabel: "Reprogramada",
    icon: CalendarSync,
    badgeClass:
      "border-sky-500/30 bg-sky-500/15 text-sky-700 dark:text-sky-400",
  },
};

export const SESSION_STATUS_LIST: SessionStatus[] = [
  "planned",
  "completed",
  "partial",
  "skipped",
  "rescheduled",
];

export interface DefaultPhaseSeed {
  name: string;
  start_date: string;
  end_date: string;
  objective: string;
  phase_order: number;
}

export const DEFAULT_5150_PHASES: DefaultPhaseSeed[] = [
  {
    name: "Adaptación y Evaluación",
    start_date: "2026-11-23",
    end_date: "2026-12-27",
    objective:
      "Consolidar hábito de entrenamiento, evaluar línea base y proteger articulaciones.",
    phase_order: 1,
  },
  {
    name: "Base Aeróbica + Natación",
    start_date: "2026-12-28",
    end_date: "2027-03-07",
    objective:
      "Construir capacidad aeróbica en Z2, técnica de natación y fuerza estructural.",
    phase_order: 2,
  },
  {
    name: "Fuerza-Resistencia y Volumen",
    start_date: "2027-03-08",
    end_date: "2027-05-09",
    objective:
      "Incrementar volumen semanal progresivo y resistencia muscular específica.",
    phase_order: 3,
  },
  {
    name: "Específica + Aguas Abiertas",
    start_date: "2027-05-10",
    end_date: "2027-07-18",
    objective:
      "Ritmos objetivo de 5150, transiciones (bricks) y adaptación a aguas abiertas.",
    phase_order: 4,
  },
  {
    name: "Puesta a Punto y Simulaciones",
    start_date: "2027-07-19",
    end_date: "2027-08-15",
    objective:
      "Simulaciones de competencia en calor/humedad y ajuste fino de nutrición.",
    phase_order: 5,
  },
  {
    name: "Descarga (Taper) y Carrera",
    start_date: "2027-08-16",
    end_date: "2027-09-05",
    objective:
      "Reducir fatiga manteniendo chispa neuromuscular rumbo al 5150 Cartagena.",
    phase_order: 6,
  },
];
