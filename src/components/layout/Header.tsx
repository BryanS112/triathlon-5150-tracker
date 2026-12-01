import Link from "next/link";
import { Bell, Gauge, Plug } from "lucide-react";
import { ThemeToggle } from "@/components/layout/ThemeToggle";
import { PwaInstallButton } from "@/components/pwa/PwaInstallButton";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface HeaderProps {
  athleteName?: string;
  todayLongLabel?: string;
  recoveryScore?: number | null;
  recoveryLabel?: string;
  recoveryOptimal?: boolean;
  weeklyLoadPct?: number;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "BS";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function Header({
  athleteName = "Brayan Sandoval",
  todayLongLabel = "Hoy",
  recoveryScore = null,
  recoveryLabel = "SIN CHECK-IN",
  recoveryOptimal = false,
  weeklyLoadPct = 0,
}: HeaderProps) {
  const initials = getInitials(athleteName);
  const clampedLoad = Math.max(0, Math.min(100, Math.round(weeklyLoadPct)));
  const hasRecoveryScore =
    recoveryScore !== null && recoveryScore !== undefined;

  return (
    <>
      {/* Barra superior en escritorio */}
      <header className="hidden md:flex sticky top-0 z-20 md:pl-64 h-14 border-b border-border bg-background/85 backdrop-blur-xl">
        <div className="mx-auto flex w-full max-w-[1360px] items-center justify-between px-6 lg:px-10">
          {/* Izquierda: Fecha actual + Estado de recuperación */}
          <div className="flex items-center gap-4 text-xs">
            <span className="font-medium text-muted-foreground">{todayLongLabel}</span>
            <span className="h-3.5 w-px bg-foreground/10" aria-hidden="true" />
            <Link
              href="/wellness"
              className="inline-flex items-center gap-2 rounded-md px-1 py-0.5 font-mono text-[11px] font-medium uppercase tracking-[0.12em] transition-opacity hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span
                aria-hidden="true"
                className={cn(
                  "size-1.5 rounded-full",
                  !hasRecoveryScore
                    ? "bg-muted-foreground"
                    : recoveryOptimal
                      ? "bg-moss"
                      : "bg-champagne"
                )}
              />
              <span
                className={cn(
                  !hasRecoveryScore
                    ? "text-muted-foreground"
                    : recoveryOptimal
                      ? "text-moss"
                      : "text-champagne"
                )}
              >
                {hasRecoveryScore
                  ? `RECUPERACIÓN ${recoveryScore}% ${recoveryLabel}`
                  : `RECUPERACIÓN · ${recoveryLabel}`}
              </span>
            </Link>
          </div>

          {/* Derecha: Barra de carga semanal Champagne + acciones */}
          <div className="flex items-center gap-5">
            <div className="flex items-center gap-3">
              <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                CARGA SEMANAL
              </span>
              <div className="h-1.5 w-28 overflow-hidden rounded-full bg-foreground/10">
                <div
                  className="h-full rounded-full bg-champagne transition-[width] duration-500"
                  style={{ width: `${clampedLoad}%` }}
                />
              </div>
              <span className="font-mono text-xs font-semibold tabular-nums text-foreground">
                {clampedLoad}%
              </span>
            </div>

            <div className="flex items-center gap-2">
              <Link
                href="/report"
                aria-label="Reporte e insights"
                title="Reporte semanal"
                className="flex size-8 items-center justify-center rounded-full border border-border bg-card text-muted-foreground transition-colors hover:border-foreground/20 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Bell className="size-3.5" aria-hidden="true" />
              </Link>
              <Link
                href="/zones"
                title={athleteName}
                aria-label={`Perfil de ${athleteName}`}
                className="flex size-8 items-center justify-center rounded-full bg-primary text-primary-foreground font-display text-[11px] font-bold tracking-tight transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {initials}
              </Link>
            </div>
          </div>
        </div>
      </header>

      {/* Header compacto superior en móvil */}
      <header className="sticky top-0 z-30 border-b border-border bg-background/90 backdrop-blur-xl pt-[env(safe-area-inset-top)] md:hidden">
        <div className="flex h-14 items-center justify-between px-4">
          <div className="flex items-center gap-2.5">
            <span className="size-2 rounded-full bg-champagne" />
            <div className="flex flex-col">
              <span className="font-display text-xs font-semibold tracking-[0.14em] uppercase text-foreground leading-none">
                5150 TRACKER
              </span>
              <span
                className={cn(
                  "mt-1 inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.14em]",
                  hasRecoveryScore && recoveryOptimal
                    ? "text-moss"
                    : "text-muted-foreground"
                )}
              >
                <span
                  className={cn(
                    "size-1.5 rounded-full",
                    hasRecoveryScore && recoveryOptimal
                      ? "bg-moss"
                      : "bg-muted-foreground"
                  )}
                />
                {hasRecoveryScore
                  ? `${recoveryScore}% ${recoveryLabel} · CARGA ${clampedLoad}%`
                  : `${recoveryLabel} · CARGA ${clampedLoad}%`}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1">
            <Link
              href="/zones"
              aria-label="Perfil y Zonas"
              title="Perfil y Zonas"
              className={buttonVariants({
                variant: "ghost",
                size: "icon",
                className: "text-muted-foreground hover:text-foreground",
              })}
            >
              <Gauge className="size-4" />
            </Link>
            <Link
              href="/integrations"
              aria-label="Integraciones"
              title="Integraciones"
              className={buttonVariants({
                variant: "ghost",
                size: "icon",
                className: "text-muted-foreground hover:text-foreground",
              })}
            >
              <Plug className="size-4" />
            </Link>
            <PwaInstallButton compact />
            <ThemeToggle />
          </div>
        </div>
      </header>
    </>
  );
}
