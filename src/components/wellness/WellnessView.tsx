"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  HeartPulse,
  Moon,
  Loader2,
  CheckCircle2,
  AlertCircle,
  ChevronDown,
  ChevronUp,
  Trash2,
  Check,
  X,
  Zap,
  Dumbbell,
} from "lucide-react";
import { ANKLE_STATUS_CONFIG, ANKLE_STATUS_LIST } from "@/lib/wellness";
import { formatShortDateES } from "@/lib/date-utils";
import {
  deleteWellnessLog,
  upsertDailyWellness,
} from "@/app/(app)/wellness/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { AnkleStatus, DailyWellness } from "@/types/database";

interface FormState {
  sleepHours: string;
  sleepQuality: number | null;
  fatigue: number | null;
  soreness: number | null;
  ankle: AnkleStatus;
  restingHr: string;
  weightKg: string;
  notes: string;
}

function formFromLog(log: DailyWellness | undefined): FormState {
  return {
    sleepHours: log?.sleep_hours != null ? String(log.sleep_hours) : "7.5",
    sleepQuality: log?.sleep_quality ?? null,
    fatigue: log?.fatigue ?? null,
    soreness: log?.soreness ?? null,
    ankle: log?.ankle_status ?? "green",
    restingHr: log?.resting_hr != null ? String(log.resting_hr) : "",
    weightKg: log?.weight_kg != null ? String(log.weight_kg) : "",
    notes: log?.notes ?? "",
  };
}

function avg(values: Array<number | null>): number | null {
  const nums = values.filter((v): v is number => v !== null && v !== undefined);
  if (nums.length === 0) return null;
  return nums.reduce((a, b) => a + b, 0) / nums.length;
}

interface ScaleProps {
  label: string;
  hint: string;
  min: number;
  max: number;
  value: number | null;
  onChange: (n: number) => void;
  disabled: boolean;
  invertTone?: boolean;
}

function ScalePicker({
  label,
  hint,
  min,
  max,
  value,
  onChange,
  disabled,
  invertTone = false,
}: ScaleProps) {
  const options = Array.from({ length: max - min + 1 }, (_, i) => min + i);
  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between">
        <Label>{label}</Label>
        <span className="text-[11px] text-muted-foreground">{hint}</span>
      </div>
      <div
        className="grid gap-1 sm:gap-1.5"
        style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
        role="group"
        aria-label={label}
      >
        {options.map((n) => {
          const selected = value === n;
          const ratio = (n - min) / (max - min);
          const tone = invertTone ? 1 - ratio : ratio;
          return (
            <button
              key={n}
              type="button"
              disabled={disabled}
              onClick={() => onChange(n)}
              aria-pressed={selected}
              className={cn(
                "min-h-11 rounded-lg border text-xs sm:text-sm font-semibold tabular-nums transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                selected
                  ? tone < 0.34
                    ? "border-moss/40 bg-moss text-primary-foreground"
                    : tone < 0.67
                    ? "border-umber/40 bg-umber text-primary-foreground"
                    : "border-burgundy/40 bg-burgundy text-primary-foreground"
                  : "border-border bg-background text-muted-foreground hover:bg-accent hover:text-foreground"
              )}
            >
              {n}
            </button>
          );
        })}
      </div>
    </div>
  );
}

interface WellnessViewProps {
  initialLogs: DailyWellness[];
  initialTodayISO: string;
}

export function WellnessView({ initialLogs, initialTodayISO }: WellnessViewProps) {
  const router = useRouter();

  const [logs, setLogs] = React.useState<DailyWellness[]>(initialLogs);
  const [logDate, setLogDate] = React.useState(initialTodayISO);
  const [form, setForm] = React.useState<FormState>(() =>
    formFromLog(initialLogs.find((l) => l.log_date === initialTodayISO))
  );
  const [showOptional, setShowOptional] = React.useState(
    () => {
      const l = initialLogs.find((x) => x.log_date === initialTodayISO);
      return Boolean(l?.resting_hr || l?.weight_kg);
    }
  );

  const [isSaving, setIsSaving] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [successMessage, setSuccessMessage] = React.useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = React.useState<string | null>(null);
  const [deletingId, setDeletingId] = React.useState<string | null>(null);

  const existingForDate = logs.find((l) => l.log_date === logDate);

  const patch = (partial: Partial<FormState>) =>
    setForm((prev) => ({ ...prev, ...partial }));

  const handleDateChange = (value: string) => {
    setLogDate(value);
    const existing = logs.find((l) => l.log_date === value);
    setForm(formFromLog(existing));
    if (existing?.resting_hr || existing?.weight_kg) setShowOptional(true);
    setErrorMessage(null);
    setSuccessMessage(null);
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    const sleepHours =
      form.sleepHours.trim() === "" ? null : Number.parseFloat(form.sleepHours);
    if (sleepHours !== null && (Number.isNaN(sleepHours) || sleepHours < 0 || sleepHours > 24)) {
      setErrorMessage("Las horas de sueño deben estar entre 0 y 24.");
      return;
    }

    const restingHr =
      form.restingHr.trim() === "" ? null : Number.parseInt(form.restingHr, 10);
    const weight =
      form.weightKg.trim() === "" ? null : Number.parseFloat(form.weightKg);

    setIsSaving(true);
    try {
      const res = await upsertDailyWellness({
        log_date: logDate,
        sleep_hours: sleepHours,
        sleep_quality: form.sleepQuality,
        fatigue: form.fatigue,
        soreness: form.soreness,
        ankle_status: form.ankle,
        resting_hr: restingHr !== null && !Number.isNaN(restingHr) ? restingHr : null,
        weight_kg: weight !== null && !Number.isNaN(weight) ? weight : null,
        notes: form.notes.trim() || null,
      });

      if (!res.ok) {
        setErrorMessage(res.error);
        return;
      }

      setLogs((prev) => {
        const without = prev.filter((l) => l.log_date !== res.data.log_date);
        return [res.data, ...without].sort((a, b) =>
          b.log_date.localeCompare(a.log_date)
        );
      });
      setSuccessMessage(
        existingForDate
          ? "Check-in actualizado correctamente."
          : "Check-in guardado correctamente."
      );
      router.refresh();
    } catch {
      setErrorMessage("Ocurrió un error inesperado al guardar el check-in.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    setErrorMessage(null);
    try {
      const res = await deleteWellnessLog(id);
      if (!res.ok) {
        setErrorMessage(res.error);
      } else {
        setLogs((prev) => prev.filter((l) => l.id !== id));
        router.refresh();
      }
    } finally {
      setDeletingId(null);
      setConfirmDeleteId(null);
    }
  };

  // Resumen de promedios de los últimos 7 días (basado en registros reales)
  const last7 = React.useMemo(() => {
    const [y, m, d] = initialTodayISO.split("-").map(Number);
    const start = new Date(y, m - 1, d - 6, 12);
    const startISO = `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, "0")}-${String(start.getDate()).padStart(2, "0")}`;
    return logs.filter(
      (l) => l.log_date >= startISO && l.log_date <= initialTodayISO
    );
  }, [logs, initialTodayISO]);

  const summary = {
    count: last7.length,
    sleep: avg(last7.map((l) => (l.sleep_hours != null ? Number(l.sleep_hours) : null))),
    fatigue: avg(last7.map((l) => l.fatigue)),
    soreness: avg(last7.map((l) => l.soreness)),
    nonGreen: last7.filter((l) => l.ankle_status !== "green").length,
  };

  const fmt = (n: number | null, digits = 1) =>
    n === null ? "—" : n.toFixed(digits);

  return (
    <div className="space-y-6">
      {/* Encabezado */}
      <div className="flex items-center gap-3 border-b border-border pb-4">
        <div className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-primary/20 bg-primary/12 text-primary">
          <HeartPulse className="size-5" />
        </div>
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-semibold tracking-tight text-foreground">
            Bienestar
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground">
            Check-in diario de recuperación · Semáforo de tobillos y pantorrillas
          </p>
        </div>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-burgundy/30 bg-burgundy/12 px-4 py-3 text-sm text-burgundy"
        >
          <AlertCircle className="size-4 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}
      {successMessage && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-moss/30 bg-moss/12 px-4 py-3 text-sm text-moss"
        >
          <CheckCircle2 className="size-4 shrink-0" />
          <span>{successMessage}</span>
        </div>
      )}

      {/* Check-in rápido */}
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Semáforo de tobillos (destacado) */}
        <Card className="p-4 sm:p-5 space-y-3">
          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Semáforo de tobillos y pantorrillas
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Define cuánto impacto puedes asumir hoy.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5" role="radiogroup" aria-label="Semáforo de tobillos">
            {ANKLE_STATUS_LIST.map((key) => {
              const cfg = ANKLE_STATUS_CONFIG[key];
              const selected = form.ankle === key;
              return (
                <button
                  key={key}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  disabled={isSaving}
                  onClick={() => patch({ ankle: key })}
                  className={cn(
                    "flex items-center gap-3 rounded-xl border p-3.5 text-left transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    selected
                      ? cfg.selectedClass
                      : "border-border bg-card hover:bg-accent/50"
                  )}
                >
                  <span
                    className={cn(
                      "size-5 shrink-0 rounded-full",
                      cfg.dotClass,
                      !selected && "opacity-40"
                    )}
                  />
                  <span>
                    <span className="block text-sm font-bold text-foreground">
                      {cfg.label}
                    </span>
                    <span className="block text-xs text-muted-foreground leading-snug">
                      {cfg.description}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </Card>

        <Card className="p-4 sm:p-5 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="wellness-date">Fecha</Label>
              <Input
                id="wellness-date"
                type="date"
                value={logDate}
                max={initialTodayISO}
                onChange={(e) => handleDateChange(e.target.value)}
                disabled={isSaving}
                required
                className="tabular-nums"
              />
              {existingForDate && (
                <p className="text-[11px] text-muted-foreground">
                  Ya existe un registro para esta fecha; se actualizará.
                </p>
              )}
            </div>

            <div className="space-y-2">
              <div className="flex items-baseline justify-between">
                <Label htmlFor="wellness-sleep" className="inline-flex items-center gap-1.5">
                  <Moon className="size-3.5 text-muted-foreground" />
                  Horas de sueño
                </Label>
                <span className="text-lg font-bold tabular-nums text-foreground">
                  {form.sleepHours === "" ? "—" : `${form.sleepHours} h`}
                </span>
              </div>
              <input
                id="wellness-sleep"
                type="range"
                min={0}
                max={12}
                step={0.5}
                value={form.sleepHours === "" ? 0 : Number(form.sleepHours)}
                onChange={(e) => patch({ sleepHours: e.target.value })}
                disabled={isSaving}
                className="h-2 w-full cursor-pointer accent-[var(--primary)]"
              />
            </div>
          </div>

          <ScalePicker
            label="Calidad de sueño"
            hint="1 = mala · 5 = excelente"
            min={1}
            max={5}
            value={form.sleepQuality}
            onChange={(n) => patch({ sleepQuality: n })}
            disabled={isSaving}
            invertTone
          />
          <ScalePicker
            label="Fatiga general"
            hint="1 = fresco · 10 = agotado"
            min={1}
            max={10}
            value={form.fatigue}
            onChange={(n) => patch({ fatigue: n })}
            disabled={isSaving}
          />
          <ScalePicker
            label="Dolor muscular"
            hint="1 = ninguno · 10 = severo"
            min={1}
            max={10}
            value={form.soreness}
            onChange={(n) => patch({ soreness: n })}
            disabled={isSaving}
          />

          {/* Opcionales plegables */}
          <div className="rounded-xl border border-border">
            <button
              type="button"
              onClick={() => setShowOptional((v) => !v)}
              className="flex w-full items-center justify-between px-3.5 py-2.5 text-sm font-medium text-muted-foreground hover:text-foreground cursor-pointer"
              aria-expanded={showOptional}
            >
              <span>Datos opcionales (FC en reposo y peso)</span>
              {showOptional ? (
                <ChevronUp className="size-4" />
              ) : (
                <ChevronDown className="size-4" />
              )}
            </button>
            {showOptional && (
              <div className="grid grid-cols-2 gap-3 border-t border-border p-3.5">
                <div className="space-y-1.5">
                  <Label htmlFor="wellness-hr">FC en reposo (ppm)</Label>
                  <Input
                    id="wellness-hr"
                    type="number"
                    inputMode="numeric"
                    min={20}
                    max={250}
                    placeholder="52"
                    value={form.restingHr}
                    onChange={(e) => patch({ restingHr: e.target.value })}
                    disabled={isSaving}
                    className="tabular-nums"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="wellness-weight">Peso corporal (kg)</Label>
                  <Input
                    id="wellness-weight"
                    type="number"
                    inputMode="decimal"
                    min={0}
                    step={0.1}
                    placeholder="72.5"
                    value={form.weightKg}
                    onChange={(e) => patch({ weightKg: e.target.value })}
                    disabled={isSaving}
                    className="tabular-nums"
                  />
                </div>
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="wellness-notes">Notas (opcional)</Label>
            <Textarea
              id="wellness-notes"
              placeholder="Molestias específicas, estrés, alimentación, sensaciones al despertar..."
              value={form.notes}
              onChange={(e) => patch({ notes: e.target.value })}
              disabled={isSaving}
            />
          </div>

          <Button type="submit" size="lg" className="w-full font-semibold" disabled={isSaving}>
            {isSaving ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                <span>Guardando check-in...</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="size-4" />
                <span>{existingForDate ? "Actualizar check-in" : "Guardar check-in"}</span>
              </>
            )}
          </Button>
        </Card>
      </form>

      {/* Resumen 7 días */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold tracking-tight text-foreground">
            Promedios de los últimos 7 días
          </h2>
          <span className="text-xs text-muted-foreground tabular-nums">
            {summary.count} {summary.count === 1 ? "registro" : "registros"}
          </span>
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
          {[
            { label: "Sueño", value: summary.sleep !== null ? `${fmt(summary.sleep)} h` : "—", icon: Moon },
            { label: "Fatiga", value: summary.fatigue !== null ? `${fmt(summary.fatigue)}/10` : "—", icon: Zap },
            { label: "Dolor muscular", value: summary.soreness !== null ? `${fmt(summary.soreness)}/10` : "—", icon: Dumbbell },
            { label: "Días con alerta de tobillo", value: summary.count > 0 ? `${summary.nonGreen}/${summary.count}` : "—", icon: HeartPulse },
          ].map((item) => (
            <Card key={item.label} className="p-3.5">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                <item.icon className="size-3.5" />
                {item.label}
              </div>
              <p className="mt-1.5 text-2xl font-bold tabular-nums text-foreground">
                {item.value}
              </p>
            </Card>
          ))}
        </div>
      </section>

      {/* Historial */}
      <section className="space-y-3">
        <h2 className="text-base font-bold tracking-tight text-foreground">
          Historial reciente (14 días)
        </h2>
        {logs.length === 0 ? (
          <Card className="p-6 text-center text-sm text-muted-foreground">
            Aún no hay check-ins registrados. Completa el de hoy arriba: toma menos de 20 segundos.
          </Card>
        ) : (
          <div className="space-y-2">
            {logs.map((log) => {
              const cfg = ANKLE_STATUS_CONFIG[log.ankle_status];
              return (
                <Card key={log.id} className="p-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold tabular-nums text-foreground">
                          {formatShortDateES(log.log_date)}
                        </span>
                        <Badge variant="outline" className={cn("gap-1.5 text-[11px]", cfg.badgeClass)}>
                          <span className={cn("size-2 rounded-full", cfg.dotClass)} />
                          Tobillos: {cfg.label}
                        </Badge>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground tabular-nums">
                        <span>
                          Sueño{" "}
                          <strong className="text-foreground">
                            {log.sleep_hours != null ? `${Number(log.sleep_hours)} h` : "—"}
                          </strong>
                          {log.sleep_quality != null && ` (calidad ${log.sleep_quality}/5)`}
                        </span>
                        <span>
                          Fatiga{" "}
                          <strong className="text-foreground">
                            {log.fatigue ?? "—"}
                          </strong>
                          /10
                        </span>
                        <span>
                          Dolor{" "}
                          <strong className="text-foreground">
                            {log.soreness ?? "—"}
                          </strong>
                          /10
                        </span>
                        {log.resting_hr != null && (
                          <span>
                            FC rep. <strong className="text-foreground">{log.resting_hr}</strong>
                          </span>
                        )}
                        {log.weight_kg != null && (
                          <span>
                            Peso <strong className="text-foreground">{Number(log.weight_kg)} kg</strong>
                          </span>
                        )}
                      </div>
                      {log.notes && (
                        <p className="text-xs text-muted-foreground leading-relaxed">
                          {log.notes}
                        </p>
                      )}
                    </div>

                    {confirmDeleteId === log.id ? (
                      <div className="flex shrink-0 items-center gap-1 rounded-md bg-destructive/10 px-2 py-1">
                        <span className="text-xs font-medium text-destructive">¿Eliminar?</span>
                        <Button
                          type="button"
                          size="icon"
                          variant="destructive"
                          className="size-6"
                          disabled={deletingId === log.id}
                          onClick={() => handleDelete(log.id)}
                          aria-label="Confirmar borrado"
                        >
                          {deletingId === log.id ? (
                            <Loader2 className="size-3 animate-spin" />
                          ) : (
                            <Check className="size-3" />
                          )}
                        </Button>
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          className="size-6"
                          onClick={() => setConfirmDeleteId(null)}
                          aria-label="Cancelar borrado"
                        >
                          <X className="size-3" />
                        </Button>
                      </div>
                    ) : (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="size-8 shrink-0 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                        onClick={() => setConfirmDeleteId(log.id)}
                        aria-label="Eliminar registro"
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    )}
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
