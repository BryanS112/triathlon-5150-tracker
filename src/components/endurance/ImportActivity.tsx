"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, CheckCircle2, FileUp, Loader2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { parseFit, parseGpx, type ImportDiscipline, type ParsedActivity } from "@/lib/activity-import";
import { saveImportedActivity } from "@/app/(app)/endurance/actions";
import type { BikeType } from "@/types/database";

const SELECT_CLASS =
  "flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

const numOrNull = (v: string): number | null => {
  if (v.trim() === "") return null;
  const n = Number(v.replace(",", "."));
  return Number.isNaN(n) ? null : n;
};

interface PreviewProps {
  parsed: ParsedActivity;
  onCancel: () => void;
  onSaved: () => void;
}

function ImportPreview({ parsed, onCancel, onSaved }: PreviewProps) {
  const [title, setTitle] = React.useState(parsed.name);
  const [date, setDate] = React.useState(parsed.date);
  const [discipline, setDiscipline] = React.useState<ImportDiscipline>(
    parsed.discipline
  );
  const [duration, setDuration] = React.useState(String(parsed.durationMin));
  const [distance, setDistance] = React.useState(
    parsed.distanceKm !== null ? String(parsed.distanceKm) : ""
  );
  const [elevation, setElevation] = React.useState(
    parsed.elevationGainM !== null ? String(parsed.elevationGainM) : ""
  );
  const [avgHr, setAvgHr] = React.useState(
    parsed.avgHr !== null ? String(parsed.avgHr) : ""
  );
  const [maxHr, setMaxHr] = React.useState(
    parsed.maxHr !== null ? String(parsed.maxHr) : ""
  );
  const [cadence, setCadence] = React.useState(
    parsed.avgCadence !== null ? String(parsed.avgCadence) : ""
  );
  const [rpe, setRpe] = React.useState("6");
  const [bikeType, setBikeType] = React.useState<BikeType>("road");
  const [notes, setNotes] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [pending, startTransition] = React.useTransition();

  const handleSave = () => {
    setError(null);
    startTransition(async () => {
      const res = await saveImportedActivity({
        source: parsed.source,
        external_id: parsed.externalId,
        activity_date: date,
        discipline,
        title,
        duration_min: Number(duration),
        distance_km: numOrNull(distance),
        elevation_gain_m: numOrNull(elevation),
        avg_cadence: numOrNull(cadence),
        avg_hr: numOrNull(avgHr),
        max_hr: numOrNull(maxHr),
        bike_type: discipline === "bike" ? bikeType : null,
        rpe: numOrNull(rpe),
        notes: notes.trim() || null,
      });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      onSaved();
    });
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="col-span-2 space-y-1.5">
          <Label htmlFor="imp-title">Título</Label>
          <Input id="imp-title" value={title} onChange={(e) => setTitle(e.target.value)} disabled={pending} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="imp-date">Fecha</Label>
          <Input id="imp-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} disabled={pending} className="tabular-nums" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="imp-disc">Disciplina</Label>
          <select id="imp-disc" value={discipline} onChange={(e) => setDiscipline(e.target.value as ImportDiscipline)} disabled={pending} className={SELECT_CLASS}>
            <option value="run">Carrera</option>
            <option value="bike">Ciclismo</option>
            <option value="swim">Natación</option>
          </select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="imp-dur">Duración (min)</Label>
          <Input id="imp-dur" inputMode="numeric" value={duration} onChange={(e) => setDuration(e.target.value)} disabled={pending} className="tabular-nums" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="imp-dist">Distancia (km)</Label>
          <Input id="imp-dist" inputMode="decimal" value={distance} onChange={(e) => setDistance(e.target.value)} disabled={pending} className="tabular-nums" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="imp-elev">Desnivel + (m)</Label>
          <Input id="imp-elev" inputMode="numeric" value={elevation} onChange={(e) => setElevation(e.target.value)} disabled={pending} className="tabular-nums" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="imp-cad">Cadencia prom.</Label>
          <Input id="imp-cad" inputMode="numeric" value={cadence} onChange={(e) => setCadence(e.target.value)} disabled={pending} className="tabular-nums" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="imp-hr">FC promedio</Label>
          <Input id="imp-hr" inputMode="numeric" value={avgHr} onChange={(e) => setAvgHr(e.target.value)} disabled={pending} className="tabular-nums" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="imp-maxhr">FC máxima</Label>
          <Input id="imp-maxhr" inputMode="numeric" value={maxHr} onChange={(e) => setMaxHr(e.target.value)} disabled={pending} className="tabular-nums" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="imp-rpe">RPE (1-10)</Label>
          <Input id="imp-rpe" inputMode="numeric" value={rpe} onChange={(e) => setRpe(e.target.value)} disabled={pending} className="tabular-nums" />
        </div>
        {discipline === "bike" && (
          <div className="space-y-1.5">
            <Label htmlFor="imp-bike">Tipo de bici</Label>
            <select id="imp-bike" value={bikeType} onChange={(e) => setBikeType(e.target.value as BikeType)} disabled={pending} className={SELECT_CLASS}>
              <option value="road">Ruta</option>
              <option value="mtb">MTB</option>
              <option value="stationary">Estática / Rodillo</option>
            </select>
          </div>
        )}
        <div className="col-span-2 space-y-1.5 sm:col-span-4">
          <Label htmlFor="imp-notes">Notas</Label>
          <Textarea id="imp-notes" value={notes} onChange={(e) => setNotes(e.target.value)} disabled={pending} className="min-h-[64px]" />
        </div>
      </div>

      {error && (
        <div role="alert" className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          <AlertCircle className="size-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="flex gap-2">
        <Button type="button" onClick={handleSave} disabled={pending} className="font-semibold">
          {pending ? <Loader2 className="size-4 animate-spin" /> : <CheckCircle2 className="size-4" />}
          <span>Guardar actividad</span>
        </Button>
        <Button type="button" variant="ghost" onClick={onCancel} disabled={pending}>
          <X className="size-4" />
          <span>Cancelar</span>
        </Button>
      </div>
    </div>
  );
}

export function ImportActivity() {
  const router = useRouter();
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [parsed, setParsed] = React.useState<ParsedActivity | null>(null);
  const [parseKey, setParseKey] = React.useState(0);
  const [error, setError] = React.useState<string | null>(null);
  const [success, setSuccess] = React.useState(false);
  const [reading, setReading] = React.useState(false);

  const reset = () => {
    setParsed(null);
    if (inputRef.current) inputRef.current.value = "";
  };

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setSuccess(false);
    setParsed(null);

    const lower = file.name.toLowerCase();
    if (!lower.endsWith(".gpx") && !lower.endsWith(".fit")) {
      setError("Formato no soportado. Selecciona un archivo .gpx o .fit.");
      return;
    }

    setReading(true);
    try {
      const result = lower.endsWith(".gpx")
        ? parseGpx(await file.text(), file.name)
        : await parseFit(await file.arrayBuffer(), file.name);
      setParsed(result);
      setParseKey((k) => k + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo leer el archivo.");
    } finally {
      setReading(false);
    }
  };

  return (
    <Card className="p-4 space-y-4">
      <div className="flex items-start gap-3">
        <div className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-primary/20 bg-primary/12 text-primary">
          <FileUp className="size-4" />
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-sm font-semibold text-foreground">
            Importar archivo (.GPX / .FIT)
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            El archivo se lee en tu dispositivo; revisa y edita los datos antes de guardar.
          </p>
        </div>
      </div>

      {!parsed && (
        <div>
          <input
            ref={inputRef}
            type="file"
            accept=".gpx,.fit"
            onChange={handleFile}
            disabled={reading}
            aria-label="Seleccionar archivo GPX o FIT"
            className="block w-full text-sm text-muted-foreground file:mr-3 file:cursor-pointer file:rounded-lg file:border file:border-border file:bg-card file:px-3 file:py-2 file:text-sm file:font-medium file:text-foreground hover:file:bg-accent"
          />
          {reading && (
            <p className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">
              <Loader2 className="size-3.5 animate-spin" /> Leyendo archivo...
            </p>
          )}
        </div>
      )}

      {error && (
        <div role="alert" className="flex items-center gap-2 rounded-lg border border-burgundy/30 bg-burgundy/12 px-3 py-2 text-sm text-burgundy">
          <AlertCircle className="size-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div role="status" className="flex items-center gap-2 rounded-lg border border-moss/30 bg-moss/12 px-3 py-2 text-sm text-moss">
          <CheckCircle2 className="size-4 shrink-0 text-moss" />
          <span>Actividad importada correctamente.</span>
        </div>
      )}

      {parsed && (
        <ImportPreview
          key={parseKey}
          parsed={parsed}
          onCancel={reset}
          onSaved={() => {
            reset();
            setSuccess(true);
            router.refresh();
          }}
        />
      )}
    </Card>
  );
}
