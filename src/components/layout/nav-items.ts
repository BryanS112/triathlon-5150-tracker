import {
  LayoutDashboard,
  CalendarDays,
  Dumbbell,
  Activity,
  HeartPulse,
  Sparkles,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  title: string;
  shortTitle: string;
  href: string;
  icon: LucideIcon;
  description: string;
}

export const NAV_ITEMS: NavItem[] = [
  {
    title: "Dashboard",
    shortTitle: "Inicio",
    href: "/",
    icon: LayoutDashboard,
    description: "Resumen diario y cuenta regresiva al 5150",
  },
  {
    title: "Calendario",
    shortTitle: "Calendario",
    href: "/calendar",
    icon: CalendarDays,
    description: "Planificado vs. Realizado",
  },
  {
    title: "Gimnasio",
    shortTitle: "Gimnasio",
    href: "/gym",
    icon: Dumbbell,
    description: "Rutina PPL + Upper/Lower y progresión",
  },
  {
    title: "Resistencia",
    shortTitle: "Resistencia",
    href: "/endurance",
    icon: Activity,
    description: "Carrera, MTB y Natación",
  },
  {
    title: "Bienestar",
    shortTitle: "Bienestar",
    href: "/wellness",
    icon: HeartPulse,
    description: "Sueño, fatiga y semáforo de tobillos",
  },
  {
    title: "Reporte IA",
    shortTitle: "Reporte IA",
    href: "/report",
    icon: Sparkles,
    description: "Exportador semanal Markdown y JSON",
  },
];
