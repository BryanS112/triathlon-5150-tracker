import Link from "next/link";
import type { TrainingPhase } from "@/types/database";
import { cn } from "@/lib/utils";
import {
  DISCIPLINE_PHOTOS,
  DisciplinePhoto,
  type PhotoDiscipline,
} from "@/components/ui/DisciplinePhoto";

const RACE_SEGMENTS: { discipline: PhotoDiscipline; distance: string }[] = [
  { discipline: "swim", distance: "1.5 km" },
  { discipline: "bike", distance: "40 km" },
  { discipline: "run", distance: "10 km" },
];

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
    <section className="space-y-5">
    <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
      {/* Izquierda: Saludo editorial y contexto de fase */}
      <div className="space-y-2">
        <div className="inline-flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-champagne">
          <span className="size-1.5 rounded-full bg-champagne" />
          <span>{eyebrowText}</span>
        </div>

        <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-foreground leading-tight">
          {greeting}, {displayName}
        </h1>

        <p className="text-sm text-muted-foreground">
          {todayLongLabel} · {raceName} ({phaseLabel} ·{" "}
          <span className="font-mono text-champagne">
            T-{Math.max(0, daysLeft)}d
          </span>
          )
        </p>
      </div>

      {/* Derecha: Tarjeta Estado Fisiológico */}
      <Link
        href="/wellness"
        className="group flex items-center justify-between gap-5 rounded-xl border border-border bg-card px-5 py-3.5 transition-colors hover:border-champagne/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:min-w-[260px]"
      >
        <div className="space-y-1">
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
            ESTADO FISIOLÓGICO
          </p>
          <div className="flex items-center gap-2">
            <span
              aria-hidden="true"
              className={cn(
                "size-2 rounded-full",
                !hasScore
                  ? "bg-muted-foreground"
                  : recoveryOptimal
                    ? "bg-moss"
                    : "bg-champagne"
              )}
            />
            <span className="font-display text-base font-semibold text-foreground tabular-nums">
              {hasScore ? `${recoveryScore}%` : "—"}
            </span>
            <span className="text-xs text-muted-foreground">· {recoverySubtitle}</span>
          </div>
        </div>
        <span
          aria-hidden="true"
          className="font-mono text-xs text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-champagne"
        >
          →
        </span>
      </Link>
    </div>

      {/* Tríptico fotográfico 5150: natación · ciclismo · carrera */}
      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        {RACE_SEGMENTS.map((seg) => (
          <Link
            key={seg.discipline}
            href="/endurance"
            className="group block space-y-1.5 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <DisciplinePhoto
              discipline={seg.discipline}
              showLabel={false}
              sizes="(min-width: 1024px) 30vw, 33vw"
              priority
              className="aspect-[4/3] rounded-xl sm:aspect-[16/10] lg:aspect-[16/9] [&_img]:transition-transform [&_img]:duration-500 group-hover:[&_img]:scale-[1.03]"
            />
            <p className="flex flex-wrap items-baseline gap-x-1.5 px-0.5 text-xs sm:text-sm font-semibold text-foreground">
              {DISCIPLINE_PHOTOS[seg.discipline].label}
              <span className="font-mono text-[11px] sm:text-xs font-medium text-muted-foreground tabular-nums">
                {seg.distance}
              </span>
            </p>
          </Link>
        ))}
      </div>
    </section>
  );
}
