"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, CheckCircle2, Loader2, Save } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { updateAthleteProfile } from "@/app/(app)/zones/actions";
import { formatShortDateES } from "@/lib/date-utils";
import type { Profile } from "@/types/database";

const numOrNull = (v: string): number | null => {
  if (v.trim() === "") return null;
  const n = Number(v.replace(",", "."));
  return Number.isNaN(n) ? null : n;
};

interface Props {
  profile: Profile | null;
  recentWeights: Array<{ log_date: string; weight_kg: number }>;
}

export function AthleteProfileCard({ profile, recentWeights }: Props) {
  const router = useRouter();
  const [pending, startTransition] = React.useTransition();
  const [name, setName] = React.useState(
    profile?.full_name?.trim() || "Brayan Sandoval"
  );
  const [raceName, setRaceName] = React.useState(
    profile?.target_race_name ?? "5150 Cartagena"
  );
  const [raceDate, setRaceDate] = React.useState(
    profile?.target_race_date ?? "2027-09-05"
  );
  const [height, setHeight] = React.useState(
    profile?.height_cm != null ? String(profile.height_cm) : ""
  );
  const [weight, setWeight] = React.useState(
    profile?.weight_kg != null ? String(profile.weight_kg) : ""
  );
  const [confirmed, setConfirmed] = React.useState(
    Boolean(profile?.weight_is_confirmed)
  );
  const [msg, setMsg] = React.useState<{ ok: boolean; text: string } | null>(null);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    startTransition(async () => {
      try {
        const res = await updateAthleteProfile({
          full_name: name.trim() || null,
          target_race_name: raceName,
          target_race_date: raceDate,
          height_cm: numOrNull(height),
          weight_kg: numOrNull(weight),
          weight_is_confirmed: confirmed,
        });
        if (!res.ok) {
          setMsg({ ok: false, text: res.error });
          return;
        }
        setMsg({ ok: true, text: "Perfil guardado." });
        router.refresh();
      } catch (err) {
        setMsg({
          ok: false,
          text:
            err instanceof Error
              ? err.message
              : "Error inesperado al guardar el perfil.",
        });
      }
    });
  };

  return (
    <Card className="p-4 space-y-4">
      <div>
        <h2 className="text-sm font-semibold text-foreground">Datos físicos básicos</h2>
        <p className="text-xs text-muted-foreground mt-0.5">
          Información de referencia para tu entrenador. No se calculan IMC, calorías ni metas de peso.
        </p>
      </div>

      <form onSubmit={handleSave} className="space-y-4">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <div className="col-span-2 space-y-1.5 sm:col-span-1">
            <Label htmlFor="pf-name">Nombre</Label>
            <Input id="pf-name" value={name} onChange={(e) => setName(e.target.value)} disabled={pending} />
          </div>
          <div className="col-span-2 space-y-1.5 sm:col-span-1">
            <Label htmlFor="pf-race">Carrera objetivo</Label>
            <Input id="pf-race" value={raceName} onChange={(e) => setRaceName(e.target.value)} disabled={pending} />
          </div>
          <div className="col-span-2 space-y-1.5 sm:col-span-1">
            <Label htmlFor="pf-date">Fecha objetivo</Label>
            <Input id="pf-date" type="date" value={raceDate} onChange={(e) => setRaceDate(e.target.value)} disabled={pending} className="tabular-nums" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="pf-height">Estatura (cm)</Label>
            <Input id="pf-height" inputMode="decimal" placeholder="172" value={height} onChange={(e) => setHeight(e.target.value)} disabled={pending} className="tabular-nums" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="pf-weight">Peso actual (kg)</Label>
            <Input id="pf-weight" inputMode="decimal" value={weight} onChange={(e) => setWeight(e.target.value)} disabled={pending} className="tabular-nums" />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-foreground">
            <input
              type="checkbox"
              checked={confirmed}
              onChange={(e) => setConfirmed(e.target.checked)}
              disabled={pending}
              className="size-4 accent-primary"
            />
            Peso confirmado con báscula
          </label>
          {!confirmed && (
            <Badge variant="outline" className="text-xs text-muted-foreground">
              Peso aproximado — pendiente de medición
            </Badge>
          )}
        </div>

        {msg && (
          <div
            role={msg.ok ? "status" : "alert"}
            className={
              msg.ok
                ? "flex items-center gap-2 rounded-lg border border-primary/30 bg-primary/10 px-3 py-2 text-sm text-foreground"
                : "flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
            }
          >
            {msg.ok ? (
              <CheckCircle2 className="size-4 shrink-0 text-primary" />
            ) : (
              <AlertCircle className="mt-0.5 size-4 shrink-0" />
            )}
            <span className="break-words">{msg.text}</span>
          </div>
        )}

        <Button type="submit" size="sm" disabled={pending} className="font-semibold">
          {pending ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}
          <span>Guardar perfil</span>
        </Button>
      </form>

      {recentWeights.length > 0 && (
        <div className="rounded-lg border border-border bg-muted/30 p-3">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Últimas mediciones registradas (Bienestar)
          </p>
          <ul className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs tabular-nums sm:grid-cols-3">
            {recentWeights.map((w) => (
              <li key={w.log_date} className="flex justify-between gap-2">
                <span className="text-muted-foreground">{formatShortDateES(w.log_date)}</span>
                <strong className="text-foreground">{w.weight_kg} kg</strong>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  );
}
