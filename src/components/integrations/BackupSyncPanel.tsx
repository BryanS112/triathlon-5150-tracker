"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  Cloud,
  Database,
  Download,
  FileJson,
  Loader2,
  RefreshCw,
  Upload,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  validateBackupPayload,
  type BackupSummary,
  type TriathlonBackupV1,
} from "@/lib/backup-schema";
import { cn } from "@/lib/utils";

const LOCAL_CACHE_KEY = "triathlon_5150_backup_cache_v1";

interface BackupSyncPanelProps {
  supabaseConfigured: boolean;
  supabaseUrl: string | null;
}

export function BackupSyncPanel({
  supabaseConfigured,
  supabaseUrl,
}: BackupSyncPanelProps) {
  const router = useRouter();
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);

  const [busyAction, setBusyAction] = React.useState<
    "export" | "import" | "sync" | null
  >(null);
  const [notice, setNotice] = React.useState<{
    ok: boolean;
    text: string;
  } | null>(null);

  const [pendingImport, setPendingImport] = React.useState<{
    fileName: string;
    data: TriathlonBackupV1;
    summary: BackupSummary;
  } | null>(null);

  const handleExport = async () => {
    setBusyAction("export");
    setNotice(null);
    try {
      let payload: TriathlonBackupV1 | null = null;
      let fromLocalCache = false;

      try {
        const res = await fetch("/api/backup", { cache: "no-store" });
        if (res.ok) {
          payload = (await res.json()) as TriathlonBackupV1;
          window.localStorage.setItem(LOCAL_CACHE_KEY, JSON.stringify(payload));
        }
      } catch {
        // Sin conexión: intentar desde caché local
      }

      if (!payload) {
        const cached = window.localStorage.getItem(LOCAL_CACHE_KEY);
        if (cached) {
          payload = JSON.parse(cached) as TriathlonBackupV1;
          fromLocalCache = true;
        }
      }

      if (!payload) {
        setNotice({
          ok: false,
          text: "No se pudo obtener el respaldo del servidor ni existe caché local aún.",
        });
        return;
      }

      const todayStr = new Date().toISOString().slice(0, 10);
      const blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: "application/json;charset=utf-8",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `5150-tracker-backup-${todayStr}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      setNotice({
        ok: true,
        text: fromLocalCache
          ? "Respaldo exportado desde caché local (sin conexión)."
          : "Respaldo JSON descargado correctamente.",
      });
    } catch {
      setNotice({
        ok: false,
        text: "Error inesperado al exportar el respaldo JSON.",
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setNotice(null);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as unknown;
      const validated = validateBackupPayload(parsed);
      if (!validated.ok) {
        setPendingImport(null);
        setNotice({ ok: false, text: validated.error });
        return;
      }

      setPendingImport({
        fileName: file.name,
        data: validated.data,
        summary: validated.summary,
      });
    } catch {
      setPendingImport(null);
      setNotice({
        ok: false,
        text: "El archivo seleccionado no es un JSON válido.",
      });
    }
  };

  const handleConfirmImport = async () => {
    if (!pendingImport) return;
    setBusyAction("import");
    setNotice(null);
    try {
      const res = await fetch("/api/backup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ backup: pendingImport.data }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        error?: string;
        supabaseSynced?: boolean;
        supabaseWarning?: string | null;
      };

      if (!res.ok || !json.ok) {
        setNotice({
          ok: false,
          text: json.error || "No se pudo restaurar el respaldo JSON.",
        });
        return;
      }

      window.localStorage.setItem(
        LOCAL_CACHE_KEY,
        JSON.stringify(pendingImport.data)
      );
      setPendingImport(null);
      setNotice({
        ok: true,
        text: json.supabaseSynced
          ? "Respaldo restaurado en la app y sincronizado con Supabase."
          : json.supabaseWarning
            ? `Respaldo restaurado localmente. Aviso Supabase: ${json.supabaseWarning}`
            : "Respaldo restaurado correctamente en la app.",
      });
      router.refresh();
    } catch {
      setNotice({
        ok: false,
        text: "Error de red al restaurar el respaldo. Verifica tu conexión.",
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleSyncSupabase = async () => {
    setBusyAction("sync");
    setNotice(null);
    try {
      const res = await fetch("/api/backup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "sync-supabase" }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        error?: string;
        summary?: BackupSummary;
      };

      if (!res.ok || !json.ok) {
        setNotice({
          ok: false,
          text:
            json.error ||
            "No se pudo sincronizar con Supabase. Asegúrate de haber ejecutado db/init.sql en tu proyecto Supabase.",
        });
        return;
      }

      const s = json.summary;
      setNotice({
        ok: true,
        text: s
          ? `Sincronizado con Supabase (${s.plannedSessions} sesiones, ${s.completedActivities} entrenamientos, ${s.wellnessLogs} wellness).`
          : "Datos sincronizados con Supabase correctamente.",
      });
    } catch {
      setNotice({
        ok: false,
        text: "Error de conexión al intentar sincronizar con Supabase.",
      });
    } finally {
      setBusyAction(null);
    }
  };

  const supabaseHost = supabaseUrl
    ? supabaseUrl.replace(/^https?:\/\//, "")
    : null;

  return (
    <Card className="p-5 space-y-4 md:col-span-2">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-primary/20 bg-primary/12 text-primary">
            <Database className="size-4" aria-hidden="true" />
          </div>
          <div>
            <h2 className="font-display text-sm font-semibold text-foreground">
              Respaldo JSON &amp; Sincronización Supabase
            </h2>
            <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
              Exporta o restaura tus entrenamientos, planes, wellness y zonas en
              un archivo JSON, o sincronízalos con tu base en Supabase.
            </p>
          </div>
        </div>

        <Badge
          variant={supabaseConfigured ? "default" : "outline"}
          className={cn(
            "gap-1.5",
            supabaseConfigured
              ? "border-moss/25 bg-moss/12 text-moss"
              : "text-muted-foreground"
          )}
        >
          <Cloud className="size-3" aria-hidden="true" />
          {supabaseConfigured
            ? `Supabase · ${supabaseHost ?? "Conectado"}`
            : "Supabase pendiente"}
        </Badge>
      </div>

      {notice && (
        <div
          role={notice.ok ? "status" : "alert"}
          aria-live="polite"
          className={cn(
            "flex items-start gap-2 rounded-lg border px-3 py-2 text-xs",
            notice.ok
              ? "border-moss/30 bg-moss/12 text-moss"
              : "border-burgundy/30 bg-burgundy/12 text-burgundy"
          )}
        >
          {notice.ok ? (
            <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-moss" />
          ) : (
            <AlertCircle className="mt-0.5 size-3.5 shrink-0 text-burgundy" />
          )}
          <span>{notice.text}</span>
        </div>
      )}

      {pendingImport && (
        <div className="rounded-xl border border-champagne/35 bg-champagne/10 p-4 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <FileJson className="mt-0.5 size-4 shrink-0 text-champagne" />
              <div>
                <p className="font-display text-xs font-semibold text-foreground">
                  Confirmar restauración: {pendingImport.fileName}
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
                  {pendingImport.summary.phases} etapas ·{" "}
                  {pendingImport.summary.plannedSessions} sesiones planificadas ·{" "}
                  {pendingImport.summary.completedActivities} entrenamientos ·{" "}
                  {pendingImport.summary.wellnessLogs} registros wellness ·{" "}
                  {pendingImport.summary.trainingZones} zonas
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setPendingImport(null)}
              aria-label="Cancelar importación"
              className="rounded-md p-1 text-muted-foreground hover:text-foreground"
            >
              <X className="size-4" />
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              size="sm"
              disabled={busyAction !== null}
              onClick={() => void handleConfirmImport()}
            >
              {busyAction === "import" ? (
                <>
                  <Loader2 className="size-3.5 animate-spin" />
                  <span>Restaurando…</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="size-3.5" />
                  <span>Confirmar y restaurar datos</span>
                </>
              )}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={busyAction !== null}
              onClick={() => setPendingImport(null)}
            >
              Cancelar
            </Button>
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2.5">
        <Button
          type="button"
          size="sm"
          disabled={busyAction !== null}
          onClick={() => void handleExport()}
        >
          {busyAction === "export" ? (
            <>
              <Loader2 className="size-3.5 animate-spin" />
              <span>Exportando…</span>
            </>
          ) : (
            <>
              <Download className="size-3.5" />
              <span>Exportar JSON</span>
            </>
          )}
        </Button>

        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json"
          onChange={(e) => void handleFileChange(e)}
          className="hidden"
          aria-label="Seleccionar archivo de respaldo JSON"
        />

        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={busyAction !== null}
          onClick={() => fileInputRef.current?.click()}
        >
          <Upload className="size-3.5" />
          <span>Importar JSON</span>
        </Button>

        {supabaseConfigured && (
          <Button
            type="button"
            size="sm"
            variant="secondary"
            disabled={busyAction !== null}
            onClick={() => void handleSyncSupabase()}
          >
            {busyAction === "sync" ? (
              <>
                <Loader2 className="size-3.5 animate-spin" />
                <span>Sincronizando…</span>
              </>
            ) : (
              <>
                <RefreshCw className="size-3.5" />
                <span>Sincronizar con Supabase</span>
              </>
            )}
          </Button>
        )}
      </div>
    </Card>
  );
}
