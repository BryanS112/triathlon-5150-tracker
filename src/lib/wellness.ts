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
    badgeClass: "border-moss/25 bg-moss/12 text-moss",
    dotClass: "bg-moss",
    selectedClass: "border-moss bg-moss/12 ring-2 ring-moss/30",
  },
  yellow: {
    key: "yellow",
    label: "Amarillo",
    description: "Molestia leve / reducir impacto",
    badgeClass: "border-umber/25 bg-umber/12 text-umber",
    dotClass: "bg-umber",
    selectedClass: "border-umber bg-umber/12 ring-2 ring-umber/30",
  },
  red: {
    key: "red",
    label: "Rojo",
    description: "Dolor o inflamación / detener impacto y evaluar",
    badgeClass: "border-burgundy/25 bg-burgundy/12 text-burgundy",
    dotClass: "bg-burgundy",
    selectedClass: "border-burgundy bg-burgundy/12 ring-2 ring-burgundy/30",
  },
};

export const ANKLE_STATUS_LIST: AnkleStatus[] = ["green", "yellow", "red"];
