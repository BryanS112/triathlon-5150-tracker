import type { AnkleStatus } from "@/types/database";

export interface AnkleStatusConfig {
  key: AnkleStatus;
  label: string;
  description: string;
  badgeClass: string;
  dotClass: string;
  selectedClass: string;
}

export const ANKLE_STATUS_CONFIG: Record<AnkleStatus, AnkleStatusConfig> = {
  green: {
    key: "green",
    label: "Verde",
    description: "Sin molestias / entrenar normal",
    badgeClass:
      "border-emerald-500/30 bg-emerald-500/15 text-emerald-700 dark:text-emerald-400",
    dotClass: "bg-emerald-500",
    selectedClass:
      "border-emerald-500 bg-emerald-500/10 ring-2 ring-emerald-500/30",
  },
  yellow: {
    key: "yellow",
    label: "Amarillo",
    description: "Molestia leve / reducir impacto",
    badgeClass:
      "border-amber-500/30 bg-amber-500/15 text-amber-700 dark:text-amber-400",
    dotClass: "bg-amber-500",
    selectedClass:
      "border-amber-500 bg-amber-500/10 ring-2 ring-amber-500/30",
  },
  red: {
    key: "red",
    label: "Rojo",
    description: "Dolor o inflamación / detener impacto y evaluar",
    badgeClass:
      "border-red-500/30 bg-red-500/15 text-red-700 dark:text-red-400",
    dotClass: "bg-red-500",
    selectedClass: "border-red-500 bg-red-500/10 ring-2 ring-red-500/30",
  },
};

export const ANKLE_STATUS_LIST: AnkleStatus[] = ["green", "yellow", "red"];
