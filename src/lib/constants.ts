import {
  Footprints,
  Bike,
  Waves,
  Dumbbell,
  Flame,
  BookOpen,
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

// Paleta Quiet Luxury: tintes al 12% con borde al 20% (ver globals.css → --tone-*).
export const DISCIPLINE_CONFIG: Record<Discipline, DisciplineVisualConfig> = {
  run: {
    key: "run",
    label: "Carrera",
    shortLabel: "Carrera",
    icon: Footprints,
    badgeClass:
      "border-moss/20 bg-moss/12 text-moss",
    dotClass: "bg-moss",
    chipClass:
      "bg-moss/12 text-moss border-moss/20",
    accentBarClass: "bg-moss",
  },
  bike: {
    key: "bike",
    label: "Ciclismo",
    shortLabel: "Ciclismo",
    icon: Bike,
    badgeClass:
      "border-umber/20 bg-umber/12 text-umber",
    dotClass: "bg-umber",
    chipClass:
      "bg-umber/12 text-umber border-umber/20",
    accentBarClass: "bg-umber",
  },
  swim: {
    key: "swim",
    label: "Natación",
    shortLabel: "Natación",
    icon: Waves,
    badgeClass:
      "border-slate-tone/20 bg-slate-tone/12 text-slate-tone",
    dotClass: "bg-slate-tone",
    chipClass:
      "bg-slate-tone/12 text-slate-tone border-slate-tone/20",
    accentBarClass: "bg-slate-tone",
  },
  gym: {
    key: "gym",
    label: "Gimnasio",
    shortLabel: "Gimnasio",
    icon: Dumbbell,
    badgeClass:
      "border-champagne/20 bg-champagne/12 text-champagne",
    dotClass: "bg-champagne",
    chipClass:
      "bg-champagne/12 text-champagne border-champagne/20",
    accentBarClass: "bg-champagne",
  },
  brick: {
    key: "brick",
    label: "Brick / Combinado",
    shortLabel: "Brick",
    icon: Flame,
    badgeClass:
      "border-burgundy/20 bg-burgundy/12 text-burgundy",
    dotClass: "bg-burgundy",
    chipClass:
      "bg-burgundy/12 text-burgundy border-burgundy/20",
    accentBarClass: "bg-burgundy",
  },
  study: {
    key: "study",
    label: "Estudio",
    shortLabel: "Estudio",
    icon: BookOpen,
    badgeClass:
      "border-slate-tone/20 bg-slate-tone/12 text-slate-tone",
    dotClass: "bg-slate-tone",
    chipClass:
      "bg-slate-tone/12 text-slate-tone border-slate-tone/20",
    accentBarClass: "bg-slate-tone",
  },
  rest: {
    key: "rest",
    label: "Descanso",
    shortLabel: "Descanso",
    icon: Moon,
    badgeClass:
      "border-border bg-muted text-muted-foreground",
    dotClass: "bg-muted-foreground/60",
    chipClass:
      "bg-muted text-muted-foreground border-border",
    accentBarClass: "bg-muted-foreground/50",
  },
};

export const DISCIPLINE_LIST: Discipline[] = [
  "run",
  "bike",
  "swim",
  "gym",
  "brick",
  "study",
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
  { value: "study", label: "Estudio" },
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
      "border-moss/20 bg-moss/12 text-moss",
  },
  partial: {
    key: "partial",
    label: "Parcial",
    actionLabel: "Parcial",
    icon: CircleDot,
    badgeClass:
      "border-umber/20 bg-umber/12 text-umber",
  },
  skipped: {
    key: "skipped",
    label: "Omitido",
    actionLabel: "Omitida",
    icon: XCircle,
    badgeClass:
      "border-burgundy/25 bg-burgundy/12 text-burgundy",
  },
  rescheduled: {
    key: "rescheduled",
    label: "Reprogramado",
    actionLabel: "Reprogramada",
    icon: CalendarSync,
    badgeClass:
      "border-slate-tone/20 bg-slate-tone/12 text-slate-tone",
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
