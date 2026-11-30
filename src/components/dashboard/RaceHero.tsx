import Link from "next/link";
import type { TrainingPhase } from "@/types/database";
import { cn } from "@/lib/utils";

interface RaceHeroProps {
  greeting: string;
  firstName: string;
  todayLongLabel: string;
  raceName: string;
  daysLeft: number;
  activePhase: TrainingPhase | null;
  recoveryScore: number | null;
  recoverySubtitle: string;
  recoveryOptimal: boolean;
}

export function RaceHero({
  greeting,
  firstName,
  todayLongLabel,
  raceName,
  daysLeft,
  activePhase,
  recoveryScore,
  recoverySubtitle,
  recoveryOptimal,
}: RaceHeroProps) {
  const displayName = firstName?.trim() || "Brayan Sandoval";
  const phaseLabel = activePhase ? activePhase.name : "Fase Base";
  const eyebrowText = activePhase
    ? `MICROCICLO · ${activePhase.name.toUpperCase()}`
    : "MICROCICLO · SEMANA DE CARGA";
  const hasScore = recoveryScore !== null && recoveryScore !== undefined;

  return (
    <section className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
      {/* Izquierda: Saludo editorial y contexto de fase */}
      <div className="space-y-2">
        <div className="inline-flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-[0.2em] text-[#c7b59d]">
          <span className="size-1.5 rounded-full bg-[#c7b59d]" />
          <span>{eyebrowText}</span>
        </div>

        <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#e6e7ee] leading-tight">
          {greeting}, {displayName}
        </h1>

        <p className="text-sm text-[#8f96a3]">
          {todayLongLabel} · {raceName} ({phaseLabel} ·{" "}
          <span className="font-mono text-[#c7b59d]">
            T-{Math.max(0, daysLeft)}d
          </span>
          )
        </p>
      </div>

      {/* Derecha: Tarjeta Estado Fisiológico */}
      <Link
        href="/wellness"
        className="group flex items-center justify-between gap-5 rounded-xl border border-white/5 bg-[#13161d] px-5 py-3.5 transition-colors hover:border-[#c7b59d]/30 lg:min-w-[260px]"
      >
        <div className="space-y-1">
          <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-[#8f96a3]">
            ESTADO FISIOLÓGICO
          </p>
          <div className="flex items-center gap-2">
            <span
              className={cn(
                "size-2 rounded-full",
                !hasScore
                  ? "bg-[#8f96a3]"
                  : recoveryOptimal
                    ? "bg-[#7fa088] shadow-[0_0_8px_rgba(127,160,136,0.75)]"
                    : "bg-[#c7b59d]"
              )}
            />
            <span className="font-display text-base font-semibold text-[#e6e7ee] tabular-nums">
              {hasScore ? `${recoveryScore}%` : "—"}
            </span>
            <span className="text-xs text-[#8f96a3]">· {recoverySubtitle}</span>
          </div>
        </div>
        <span className="font-mono text-xs text-[#8f96a3] transition-transform group-hover:translate-x-0.5 group-hover:text-[#c7b59d]">
          →
        </span>
      </Link>
    </section>
  );
}
