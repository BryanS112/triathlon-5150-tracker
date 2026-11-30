"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, CheckCircle2, Loader2, Save, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { upsertTrainingZones } from "@/app/(app)/zones/actions";
import { parsePaceInput } from "@/lib/format-metrics";
import type { TrainingZone, ZoneEntry, ZoneKey } from "@/types/database";

type Discipline = "run" | "bike" | "swim";

const KEYS: ZoneKey[] = ["Z1", "Z2", "Z3", "Z4", "Z5"];

const METRIC_LABEL: Record<Discipline, string> = {
  run: "Ritmo (mm:ss /km)",
  bike: "Velocidad (km/h)",
  swim: "Ritmo (mm:ss /100m)",
};

const METRIC_PLACEHOLDER: Record<Discipline, string> = {
  run: "Ej. 5:20 - 5:45",
  bike: "Ej. 28.0 - 32.0",
  swim: "Ej. 1:55 - 2:05",
};

const emptyZones = (): ZoneEntry[] =>
  KEYS.map((zone) => ({
    zone,
    name: "",
    metric_range: "",
    hr_range: "",
    rpe_range: "",
    purpose: "",
  }));

const numOrNull = (v: string): number | null => {
  if (v.trim() === "") return null;
  const n = Number(v);
  return Number.isNaN(n) ? null : n;
};

interface Props {
  discipline: Discipline;
  saved: TrainingZone | null;
}

/** Normaliza lo guardado a exactamente Z1..Z5. */
function normalize(saved: TrainingZone | null): ZoneEntry[] {
  if (!saved || !Array.isArray(saved.zones) || saved.zones.length === 0) {
    return emptyZones();
  }
  return KEYS.map(
    (k) =>
      saved.zones.find((z) => z.zone === k) ?? {
        zone: k,
        name: "",
        metric_range: "",
        hr_range: "",
        rpe_range: "",
        purpose: "",
      }
  );
}

export function ZonesEditor({ discipline, saved }: Props) {
  const router = useRouter();
  const hasSaved = Boolean(saved && saved.zones?.length > 0);
  const [initialized, setInitialized] = React.useState(hasSaved);
  const [zones, setZones] = React.useState<ZoneEntry[]>(() => normalize(saved));
  const [test, setTest] = React.useState(saved?.calibration_test ?? "");
  const [testDate, setTestDate] = React.useState(saved?.calibration_date ?? "");
  const [hrMax, setHrMax] = React.useState(saved?.hr_max != null ? String(saved.hr_max) : "");
  const [hrRest, setHrRest] = React.useState(saved?.hr_rest != null ? String(saved.hr_rest) : "");
  const [notes, setNotes] = React.useState(saved?.notes ?? "");
  const [pending, startTransition] = React.useTransition();
  const [msg, setMsg] = React.useState<{ ok: boolean; text: string } | null>(null);

  const setField = (i: number, field: keyof ZoneEntry, value: string) =>
    setZones((prev) => prev.map((z, idx) => (idx === i ? { ...z, [field]: value } : z)));

  const handleSave = () => {
    setMsg(null);

    if (discipline === "run" || discipline === "swim") {
      for (const z of zones) {
        const raw = z.metric_range.trim();
        if (!raw) continue;
        const cleaned = raw.replace(/\s*\/(?:km|100m)\s*/gi, "");
        const parts = cleaned
          .split(/\s*(?:-|–|—|a)\s*/i)
          .map((p) => p.trim())
          .filter(Boolean);
        if (parts.length === 0) continue;
        for (const part of parts) {
          const parsed = parsePaceInput(part);
          if (!parsed.ok) {
            setMsg({
              ok: false,
              text: `${z.zone}: ${parsed.error}`,
            });
            return;
          }
        }
      }
    }

    startTransition(async () => {
      const res = await upsertTrainingZones(discipline, {
        calibration_test: test.trim() || null,
        calibration_date: testDate || null,
        hr_max: numOrNull(hrMax),
        hr_rest: numOrNull(hrRest),
        notes: notes.trim() || null,
        zones,
      });
      if (!res.ok) {
        setMsg({ ok: false, text: res.error });
        return;
      }
      setMsg({ ok: true, text: "Zonas guardadas." });
      router.refresh();
    });
  };

  if (!initialized) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border px-4 py-10 text-center">
        <p className="text-sm font-semibold text-foreground">
          Pendiente de prueba física — entrenar por RPE y sensaciones
        </p>
        <p className="max-w-md text-xs text-muted-foreground">
          Cuando completes una prueba de calibración, inicializa las 5 zonas y llénalas con tus valores reales.
        </p>
        <Button type="button" size="sm" onClick={() => setInitialized(true)}>
          <Plus className="size-4" />
          <span>Inicializar zonas Z1–Z5</span>
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="col-span-2 space-y-1.5">
          <Label htmlFor={`${discipline}-test`}>Prueba física</Label>
          <Input id={`${discipline}-test`} placeholder="Test Zona 2 30 min" value={test} onChange={(e) => setTest(e.target.value)} disabled={pending} />
        </div>
        <div className="col-span-2 space-y-1.5 sm:col-span-2">
          <Label htmlFor={`${discipline}-tdate`}>Fecha de la prueba</Label>
          <Input id={`${discipline}-tdate`} type="date" value={testDate} onChange={(e) => setTestDate(e.target.value)} disabled={pending} className="tabular-nums" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`${discipline}-hrmax`}>FC máx (opcional)</Label>
          <Input id={`${discipline}-hrmax`} inputMode="numeric" value={hrMax} onChange={(e) => setHrMax(e.target.value)} disabled={pending} className="tabular-nums" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`${discipline}-hrrest`}>FC reposo (opcional)</Label>
          <Input id={`${discipline}-hrrest`} inputMode="numeric" value={hrRest} onChange={(e) => setHrRest(e.target.value)} disabled={pending} className="tabular-nums" />
        </div>
        <div className="col-span-2 space-y-1.5">
          <Label htmlFor={`${discipline}-notes`}>Notas</Label>
          <Textarea id={`${discipline}-notes`} value={notes} onChange={(e) => setNotes(e.target.value)} disabled={pending} className="min-h-[40px] h-10" />
        </div>
      </div>

      <div className="space-y-3">
        {zones.map((z, i) => (
          <div key={z.zone} className="rounded-xl border border-border bg-card p-3">
            <div className="mb-2 flex items-center gap-2">
              <span className="inline-flex size-7 items-center justify-center rounded-lg bg-primary/10 text-xs font-bold text-primary tabular-nums">
                {z.zone}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <div className="space-y-1">
                <Label className="text-[11px]" htmlFor={`${discipline}-${z.zone}-n`}>Nombre</Label>
                <Input id={`${discipline}-${z.zone}-n`} value={z.name} onChange={(e) => setField(i, "name", e.target.value)} disabled={pending} />
              </div>
              <div className="space-y-1">
                <Label className="text-[11px]" htmlFor={`${discipline}-${z.zone}-m`}>{METRIC_LABEL[discipline]}</Label>
                <Input id={`${discipline}-${z.zone}-m`} placeholder={METRIC_PLACEHOLDER[discipline]} value={z.metric_range} onChange={(e) => setField(i, "metric_range", e.target.value)} disabled={pending} className="tabular-nums font-mono" />
              </div>
              <div className="space-y-1">
                <Label className="text-[11px]" htmlFor={`${discipline}-${z.zone}-h`}>FC (opcional)</Label>
                <Input id={`${discipline}-${z.zone}-h`} value={z.hr_range} onChange={(e) => setField(i, "hr_range", e.target.value)} disabled={pending} className="tabular-nums" />
              </div>
              <div className="space-y-1">
                <Label className="text-[11px]" htmlFor={`${discipline}-${z.zone}-r`}>RPE (1–10)</Label>
                <Input id={`${discipline}-${z.zone}-r`} placeholder="3-4" value={z.rpe_range} onChange={(e) => setField(i, "rpe_range", e.target.value)} disabled={pending} className="tabular-nums" />
              </div>
              <div className="col-span-2 space-y-1 sm:col-span-4">
                <Label className="text-[11px]" htmlFor={`${discipline}-${z.zone}-p`}>Propósito</Label>
                <Input id={`${discipline}-${z.zone}-p`} value={z.purpose} onChange={(e) => setField(i, "purpose", e.target.value)} disabled={pending} />
              </div>
            </div>
          </div>
        ))}
      </div>

      {msg && (
        <div
          role={msg.ok ? "status" : "alert"}
          className={
            msg.ok
              ? "flex items-center gap-2 rounded-lg border border-primary/30 bg-primary/10 px-3 py-2 text-sm text-foreground"
              : "flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
          }
        >
          {msg.ok ? <CheckCircle2 className="size-4 text-primary" /> : <AlertCircle className="size-4" />}
          <span>{msg.text}</span>
        </div>
      )}

      <Button type="button" size="sm" onClick={handleSave} disabled={pending} className="font-semibold">
        {pending ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}
        <span>Guardar zonas</span>
      </Button>
    </div>
  );
}
