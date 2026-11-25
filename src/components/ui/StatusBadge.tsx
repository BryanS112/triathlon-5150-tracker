import { CheckCircle2, CircleDashed, Moon, XCircle } from "lucide-react";
import type { SessionStatus } from "@/types/database";
import { SESSION_STATUS_CONFIG } from "@/lib/constants";
import { cn } from "@/lib/utils";

/**
 * Estado diario usado por el motor de racha (adaptado de _handoff/src/types).
 * Se mantiene separado de `SessionStatus` (estado real de `planned_sessions`).
 */
export type DayStatus = "COMPLETED" | "PENDING" | "MISSED" | "REST_SCHEDULED";

const DAY_STATUS_CONFIG: Record<
  DayStatus,
  { label: string; className: string; icon: typeof CheckCircle2 }
> = {
  COMPLETED: {
    label: "Completado",
    className: "border-moss/20 bg-moss/12 text-moss",
    icon: CheckCircle2,
  },
  PENDING: {
    label: "Pendiente",
    className: "border-champagne/20 bg-champagne/12 text-champagne",
    icon: CircleDashed,
  },
  MISSED: {
    label: "Incumplido",
    className: "border-burgundy/25 bg-burgundy/12 text-burgundy",
    icon: XCircle,
  },
  REST_SCHEDULED: {
    label: "Descanso protegido",
    className: "border-slate-tone/20 bg-slate-tone/12 text-slate-tone",
    icon: Moon,
  },
};

type StatusBadgeProps = {
  size?: "sm" | "md";
  showIcon?: boolean;
  className?: string;
} & (
  | { kind: "session"; status: SessionStatus }
  | { kind: "day"; status: DayStatus }
);

/** Chip de estado con tinte al 12% y borde al 20% (Quiet Luxury). */
export function StatusBadge(props: StatusBadgeProps) {
  const { size = "sm", showIcon = true, className } = props;

  let label: string;
  let toneClass: string;
  let Icon: typeof CheckCircle2;

  if (props.kind === "session") {
    const cfg = SESSION_STATUS_CONFIG[props.status];
    label = cfg.label;
    toneClass = cfg.badgeClass;
    Icon = cfg.icon;
  } else {
    const cfg = DAY_STATUS_CONFIG[props.status];
    label = cfg.label;
    toneClass = cfg.className;
    Icon = cfg.icon;
  }

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border font-medium tracking-wide whitespace-nowrap",
        size === "sm" ? "px-2 py-0.5 text-[11px]" : "px-2.5 py-1 text-xs",
        toneClass,
        className
      )}
    >
      {showIcon && <Icon className={size === "sm" ? "size-3" : "size-3.5"} />}
      {label}
    </span>
  );
}
