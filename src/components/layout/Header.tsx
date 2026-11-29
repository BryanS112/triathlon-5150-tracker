import Link from "next/link";
import { Bell, Gauge, LogOut, Plug } from "lucide-react";
import { ThemeToggle } from "@/components/layout/ThemeToggle";
import { Button, buttonVariants } from "@/components/ui/button";
import { signOut } from "@/app/auth/actions";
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
      <header className="hidden md:flex sticky top-0 z-20 md:pl-64 h-14 border-b border-white/5 bg-[#0c0e13]/85 backdrop-blur-xl">
        <div className="mx-auto flex w-full max-w-[1360px] items-center justify-between px-6 lg:px-10">
          {/* Izquierda: Fecha actual + Estado de recuperación */}
          <div className="flex items-center gap-4 text-xs">
            <span className="font-medium text-[#8f96a3]">{todayLongLabel}</span>
            <span className="h-3.5 w-px bg-white/10" aria-hidden="true" />
            <Link
              href="/wellness"
              className="inline-flex items-center gap-2 font-mono text-[11px] font-medium uppercase tracking-[0.12em] transition-opacity hover:opacity-80"
            >
              <span
                className={cn(
                  "size-1.5 rounded-full",
                  !hasRecoveryScore
                    ? "bg-[#8f96a3]"
                    : recoveryOptimal
                      ? "bg-[#7fa088] shadow-[0_0_8px_rgba(127,160,136,0.8)]"
                      : "bg-[#c7b59d]"
                )}
              />
              <span
                className={cn(
                  !hasRecoveryScore
                    ? "text-[#8f96a3]"
                    : recoveryOptimal
                      ? "text-[#7fa088]"
                      : "text-[#c7b59d]"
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
              <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#8f96a3]">
                CARGA SEMANAL
              </span>
              <div className="h-1.5 w-28 overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-[#c7b59d] transition-all duration-500"
                  style={{ width: `${clampedLoad}%` }}
                />
              </div>
              <span className="font-mono text-xs font-semibold tabular-nums text-[#e6e7ee]">
                {clampedLoad}%
              </span>
            </div>

            <div className="flex items-center gap-2">
              <Link
                href="/report"
                aria-label="Reporte e insights"
                title="Reporte semanal"
                className="flex size-8 items-center justify-center rounded-full border border-white/5 bg-[#13161d] text-[#8f96a3] transition-colors hover:border-white/15 hover:text-[#e6e7ee]"
              >
                <Bell className="size-3.5" />
              </Link>
              <Link
                href="/zones"
                title={athleteName}
                className="flex size-8 items-center justify-center rounded-full bg-[#c7b59d] text-[#0c0e13] font-display text-[11px] font-bold tracking-tight transition-transform hover:scale-105"
              >
                {initials}
              </Link>
            </div>
          </div>
        </div>
      </header>

      {/* Header compacto superior en móvil */}
      <header className="sticky top-0 z-30 border-b border-white/5 bg-[#090b0f]/90 backdrop-blur-xl pt-[env(safe-area-inset-top)] md:hidden">
        <div className="flex h-14 items-center justify-between px-4">
          <div className="flex items-center gap-2.5">
            <span className="size-2 rounded-full bg-[#c7b59d]" />
            <div className="flex flex-col">
              <span className="font-display text-xs font-semibold tracking-[0.14em] uppercase text-[#e6e7ee] leading-none">
                5150 TRACKER
              </span>
              <span
                className={cn(
                  "mt-1 inline-flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.14em]",
                  hasRecoveryScore && recoveryOptimal
                    ? "text-[#7fa088]"
                    : "text-[#8f96a3]"
                )}
              >
                <span
                  className={cn(
                    "size-1.5 rounded-full",
                    hasRecoveryScore && recoveryOptimal
                      ? "bg-[#7fa088]"
                      : "bg-[#8f96a3]"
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
                className: "text-[#8f96a3] hover:text-[#e6e7ee]",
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
                className: "text-[#8f96a3] hover:text-[#e6e7ee]",
              })}
            >
              <Plug className="size-4" />
            </Link>
            <ThemeToggle />
            <form action={signOut}>
              <Button
                type="submit"
                variant="ghost"
                size="icon"
                aria-label="Cerrar sesión"
                title="Cerrar sesión"
                className="text-[#8f96a3] hover:text-[#e57373] hover:bg-[#e57373]/10"
              >
                <LogOut className="size-4" />
              </Button>
            </form>
          </div>
        </div>
      </header>
    </>
  );
}
