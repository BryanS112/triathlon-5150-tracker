import {
  LayoutDashboard,
  CalendarDays,
  Dumbbell,
  Activity,
  MoonStar,
  Sparkles,
  SlidersHorizontal,
  Plug,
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
    title: "Sesión de Hoy",
    shortTitle: "Hoy",
    href: "/#sesion-hoy",
    icon: Dumbbell,
    description: "Protocolo y bloques de trabajo del día",
  },
  {
    title: "Rendimiento & Disciplinas",
    shortTitle: "Rendimiento",
    href: "/endurance",
    icon: Activity,
    description: "Ciclismo, Carrera, Natación y TSB",
  },
  {
    title: "Recuperación",
    shortTitle: "Recuperación",
    href: "/wellness",
    icon: MoonStar,
    description: "Sueño, fatiga y semáforo de tobillos",
  },
  {
    title: "Reporte IA",
    shortTitle: "Reporte",
    href: "/report",
    icon: Sparkles,
    description: "Exportador semanal Markdown y JSON",
  },
];

export const SECONDARY_NAV_ITEMS: NavItem[] = [
  {
    title: "Zonas & Ajustes",
    shortTitle: "Ajustes",
    href: "/zones",
    icon: SlidersHorizontal,
    description: "Perfil, zonas de potencia, ritmo y FC",
  },
  {
    title: "Integraciones",
    shortTitle: "Conexiones",
    href: "/integrations",
    icon: Plug,
    description: "Strava, Notion y calendario ICS",
  },
];
