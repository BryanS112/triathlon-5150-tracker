"use client";

import * as React from "react";
import { Gauge } from "lucide-react";
import { Card } from "@/components/ui/card";
import { AthleteProfileCard } from "@/components/zones/AthleteProfileCard";
import { ZonesEditor } from "@/components/zones/ZonesEditor";
import { cn } from "@/lib/utils";
import type { Profile, TrainingZone } from "@/types/database";

type Discipline = "run" | "bike" | "swim";

const TABS: Array<{ key: Discipline; label: string }> = [
  { key: "run", label: "Carrera" },
  { key: "bike", label: "Ciclismo" },
  { key: "swim", label: "Natación" },
];

interface Props {
  profile: Profile | null;
  zones: TrainingZone[];
  recentWeights: Array<{ log_date: string; weight_kg: number }>;
}

export function ZonesView({ profile, zones, recentWeights }: Props) {
  const [tab, setTab] = React.useState<Discipline>("run");
  const saved = zones.find((z) => z.discipline === tab) ?? null;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3 border-b border-border pb-4">
        <div className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-primary/20 bg-primary/12 text-primary">
          <Gauge className="size-5" />
        </div>
        <div>
          <h1 className="font-display text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
            Perfil y Zonas
          </h1>
          <p className="text-xs text-muted-foreground sm:text-sm">
            Datos del atleta y zonas de entrenamiento por disciplina
          </p>
        </div>
      </div>

      <AthleteProfileCard profile={profile} recentWeights={recentWeights} />

      <Card className="p-4 space-y-4">
        <div>
          <h2 className="font-display text-sm font-semibold text-foreground">
            Zonas por disciplina
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            Solo se guardan valores que tú ingreses a partir de pruebas reales.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Disciplina"
          className="grid w-full grid-cols-3 rounded-lg border border-border bg-muted/40 p-1 sm:inline-flex sm:w-auto"
        >
          {TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={tab === t.key}
              onClick={() => setTab(t.key)}
              className={cn(
                "min-h-10 sm:min-h-8 rounded-md px-4 py-1.5 text-xs font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                tab === t.key
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {t.label}
            </button>
          ))}
        </div>

        <ZonesEditor
          key={`${tab}-${saved?.updated_at ?? "none"}`}
          discipline={tab}
          saved={saved}
        />
      </Card>
    </div>
  );
}
