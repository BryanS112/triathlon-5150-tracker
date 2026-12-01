"use client";

import * as React from "react";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  Loader2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { DISCIPLINE_CONFIG } from "@/lib/constants";
import { formatShortDateES } from "@/lib/date-utils";
import {
  PLAN_JSON_EXAMPLE,
  parsePlanText,
  type ImportedSession,
} from "@/lib/plan-import";
import { cn } from "@/lib/utils";
import type { PlannedSession } from "@/types/database";

interface ImportPlanModalProps {
  existingSessions: PlannedSession[];
  onClose: () => void;
  onConfirm: (
    sessions: ImportedSession[]
  ) => Promise<{ ok: boolean; error?: string }>;
}

export function ImportPlanModal({
  existingSessions,
  onClose,
  onConfirm,
}: ImportPlanModalProps) {
  const [step, setStep] = React.useState<1 | 2>(1);
  const [text, setText] = React.useState("");
  const [showExample, setShowExample] = React.useState(false);
  const [errors, setErrors] = React.useState<string[]>([]);
  const [parsed, setParsed] = React.useState<ImportedSession[]>([]);
  const [selected, setSelected] = React.useState<boolean[]>([]);
  const [saving, setSaving] = React.useState(false);
  const [saveError, setSaveError] = React.useState<string | null>(null);

  const existingByDate = React.useMemo(() => {
    const map = new Map<string, PlannedSession[]>();
    for (const s of existingSessions) {
      const list = map.get(s.scheduled_date) ?? [];
      list.push(s);
      map.set(s.scheduled_date, list);
    }
    return map;
  }, [existingSessions]);

  const handleValidate = () => {
    const res = parsePlanText(text);
    if (!res.ok) {
      setErrors(res.errors);
      return;
    }
    setErrors([]);
    const sorted = [...res.sessions].sort((a, b) =>
      `${a.scheduled_date}${a.scheduled_time ?? ""}`.localeCompare(
        `${b.scheduled_date}${b.scheduled_time ?? ""}`
      )
    );
    setParsed(sorted);
    setSelected(sorted.map(() => true));
    setStep(2);
  };

  const selectedCount = selected.filter(Boolean).length;

  const handleConfirm = async () => {
    const chosen = parsed.filter((_, i) => selected[i]);
    if (chosen.length === 0) return;
    setSaving(true);
    setSaveError(null);
    const res = await onConfirm(chosen);
    setSaving(false);
    if (!res.ok) {
      setSaveError(res.error ?? "No se pudo importar el plan.");
      return;
    }
    onClose();
  };

  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !saving) {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [saving, onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm p-0 sm:items-center sm:p-4 overscroll-contain"
      role="dialog"
      aria-modal="true"
      aria-label="Importar plan (JSON)"
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) {
          onClose();
        }
      }}
    >
      <div className="flex max-h-[92dvh] w-full max-w-2xl flex-col rounded-t-2xl border border-border bg-card sm:rounded-xl overscroll-contain">
        <div className="flex items-start justify-between gap-3 border-b border-border px-4 py-3.5">
          <div>
            <h2 className="font-display text-base font-semibold text-foreground">
              Importar plan (JSON)
            </h2>
            <p className="text-xs text-muted-foreground tabular-nums">
              Paso {step} de 2 · {step === 1 ? "Validar y revisar" : "Confirmar"}
            </p>
          </div>
          <Button type="button" variant="ghost" size="icon" onClick={onClose} aria-label="Cerrar" disabled={saving}>
            <X className="size-4" />
          </Button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4">
          {step === 1 ? (
            <>
              <p className="text-xs text-muted-foreground">
                Pega el JSON propuesto por tu Coach IA. Nada se guarda hasta que revises y confirmes.
              </p>
              <Textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder='{ "sessions": [ ... ] }'
                aria-label="JSON del plan"
                className="min-h-[220px] font-mono text-xs"
              />

              <div>
                <button
                  type="button"
                  onClick={() => setShowExample((v) => !v)}
                  aria-expanded={showExample}
                  className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-primary"
                >
                  <ChevronDown className={cn("size-4 transition-transform", showExample && "rotate-180")} />
                  Ver formato esperado
                </button>
                {showExample && (
                  <pre className="mt-2 max-h-64 overflow-auto rounded-lg border border-border bg-muted/30 p-3 font-mono text-[11px] leading-relaxed text-foreground">
                    {PLAN_JSON_EXAMPLE}
                  </pre>
                )}
              </div>

              {errors.length > 0 && (
                <div role="alert" className="space-y-1 rounded-lg border border-burgundy/30 bg-burgundy/12 px-3 py-2 text-xs text-burgundy">
                  <p className="flex items-center gap-2 font-semibold">
                    <AlertCircle className="size-4" /> No se puede importar:
                  </p>
                  <ul className="list-disc space-y-0.5 pl-6">
                    {errors.slice(0, 12).map((e, i) => (
                      <li key={i}>{e}</li>
                    ))}
                  </ul>
                  {errors.length > 12 && <p>… y {errors.length - 12} errores más.</p>}
                </div>
              )}
            </>
          ) : (
            <>
              <div className="flex items-center gap-2 rounded-lg border border-primary/25 bg-primary/10 px-3 py-2 text-xs text-foreground">
                <CheckCircle2 className="size-4 text-primary" />
                <span>
                  JSON válido. Revisa cada sesión y desmarca las que no quieras agregar.
                </span>
              </div>

              <ul className="space-y-2">
                {parsed.map((s, i) => {
                  const cfg = DISCIPLINE_CONFIG[s.discipline];
                  const Icon = cfg.icon;
                  const overlaps = existingByDate.get(s.scheduled_date) ?? [];
                  return (
                    <li
                      key={i}
                      className={cn(
                        "rounded-xl border p-3 transition-opacity",
                        selected[i] ? "border-border" : "border-dashed border-border opacity-50"
                      )}
                    >
                      <label className="flex cursor-pointer items-start gap-3">
                        <input
                          type="checkbox"
                          checked={selected[i] ?? false}
                          onChange={(e) =>
                            setSelected((prev) => prev.map((v, idx) => (idx === i ? e.target.checked : v)))
                          }
                          disabled={saving}
                          className="mt-1 size-4 accent-primary"
                        />
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-2 text-xs tabular-nums text-muted-foreground">
                            <span className="font-semibold text-foreground">
                              {formatShortDateES(s.scheduled_date)}
                            </span>
                            {s.scheduled_time && <span>{s.scheduled_time}</span>}
                            <span className="inline-flex items-center gap-1">
                              <Icon className="size-3.5" /> {cfg.label}
                            </span>
                          </div>
                          <p className="font-display text-sm font-semibold text-foreground">{s.title}</p>
                          <p className="text-xs text-muted-foreground tabular-nums">
                            {[
                              s.target_duration_min !== null ? `${s.target_duration_min} min` : null,
                              s.target_distance_km !== null ? `${s.target_distance_km} km` : null,
                              s.target_rpe !== null ? `RPE ${s.target_rpe}` : null,
                            ]
                              .filter(Boolean)
                              .join(" · ") || "Sin objetivos numéricos"}
                          </p>
                          {s.notes && <p className="text-xs italic text-muted-foreground">{s.notes}</p>}
                          {overlaps.length > 0 && (
                            <p className="flex items-start gap-1.5 rounded-md border border-umber/25 bg-umber/12 px-2 py-1 text-xs text-umber">
                              <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
                              <span>
                                Posible solapamiento: ya hay {overlaps.length} sesión(es) ese día (
                                {overlaps.map((o) => o.title).join(", ")}).
                              </span>
                            </p>
                          )}
                        </div>
                      </label>
                    </li>
                  );
                })}
              </ul>

              {saveError && (
                <div role="alert" className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                  <AlertCircle className="size-4" />
                  <span>{saveError}</span>
                </div>
              )}
            </>
          )}
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-border px-4 py-3">
          {step === 1 ? (
            <>
              <Button type="button" variant="ghost" onClick={onClose}>
                Cancelar
              </Button>
              <Button type="button" onClick={handleValidate} disabled={!text.trim()} className="font-semibold">
                Validar y revisar
              </Button>
            </>
          ) : (
            <>
              <Button type="button" variant="ghost" onClick={() => setStep(1)} disabled={saving}>
                Volver
              </Button>
              <Button
                type="button"
                onClick={handleConfirm}
                disabled={saving || selectedCount === 0}
                className="font-semibold"
              >
                {saving && <Loader2 className="size-4 animate-spin" />}
                <span>
                  Confirmar e importar ({selectedCount})
                </span>
              </Button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
