"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CalendarDays,
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileText,
  FileUp,
  Loader2,
  Plug,
  RefreshCw,
  Send,
  Unplug,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SyncStravaButton } from "@/components/integrations/SyncStravaButton";
import { BackupSyncPanel } from "@/components/integrations/BackupSyncPanel";
import {
  disconnectProvider,
  exportPlannedSessionsForNotion,
  generateIcsToken,
  saveNotionConfig,
  syncAllPlannedToNotion,
} from "@/app/(app)/integrations/actions";
import { cn } from "@/lib/utils";
import type { IntegrationProvider } from "@/types/database";

export interface IntegrationsViewProps {
  stravaConfigured: boolean;
  stravaConnected: boolean;
  stravaFlash: string | null;
  stravaErrorDetail?: string | null;
  appUrl: string;
  callbackUrl: string;
  icsUrl: string | null;
  notionConnected: boolean;
  notionDatabaseId: string | null;
  supabaseConfigured?: boolean;
  supabaseUrl?: string | null;
}

const STRAVA_FLASH: Record<string, { ok: boolean; text: string }> = {
  connected: { ok: true, text: "Strava conectado correctamente." },
  not_configured: {
    ok: false,
    text: "Strava aún no está configurado en el servidor.",
  },
  denied: { ok: false, text: "Cancelaste la autorización de Strava." },
  invalid_state: {
    ok: false,
    text: "La verificación de seguridad falló. Inténtalo de nuevo.",
  },
  token_error: { ok: false, text: "Strava rechazó el intercambio de credenciales." },
  save_error: { ok: false, text: "No se pudo guardar la conexión de Strava." },
};

function StatusBadge({ connected }: { connected: boolean }) {
  return connected ? (
    <Badge className="gap-1 border-moss/25 bg-moss/12 text-moss">
      <CheckCircle2 className="size-3" /> Conectado
    </Badge>
  ) : (
    <Badge variant="outline" className="text-muted-foreground">
      Pendiente
    </Badge>
  );
}

function CardHeader({
  icon: Icon,
  title,
  description,
  connected,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
  connected: boolean;
}) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="flex items-start gap-3">
        <div className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-primary/20 bg-primary/12 text-primary">
          <Icon className="size-4" />
        </div>
        <div>
          <h2 className="font-display text-sm font-semibold text-foreground">
            {title}
          </h2>
          <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
            {description}
          </p>
        </div>
      </div>
      <StatusBadge connected={connected} />
    </div>
  );
}

function Notice({ ok, children }: { ok: boolean; children: React.ReactNode }) {
  return (
    <div
      role={ok ? "status" : "alert"}
      className={cn(
        "flex items-start gap-2 rounded-lg border px-3 py-2 text-xs",
        ok
          ? "border-moss/30 bg-moss/12 text-moss"
          : "border-burgundy/30 bg-burgundy/12 text-burgundy"
      )}
    >
      {ok ? (
        <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-moss" />
      ) : (
        <AlertCircle className="mt-0.5 size-3.5 shrink-0 text-burgundy" />
      )}
      <div>{children}</div>
    </div>
  );
}

export function IntegrationsView(props: IntegrationsViewProps) {
  const router = useRouter();
  const [pending, startTransition] = React.useTransition();
  const [error, setError] = React.useState<string | null>(null);
  const [copied, setCopied] = React.useState(false);
  const [notionToken, setNotionToken] = React.useState("");
  const [notionDb, setNotionDb] = React.useState("");
  const [notionStatusMsg, setNotionStatusMsg] = React.useState<string | null>(
    null
  );

  const handleSyncAllNotion = () => {
    setError(null);
    setNotionStatusMsg(null);
    startTransition(async () => {
      const res = await syncAllPlannedToNotion();
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setNotionStatusMsg(
        `Sincronización completada: ${res.data.created} páginas nuevas y ${res.data.updated} actualizadas (${res.data.total} sesiones en total).`
      );
      router.refresh();
    });
  };

  const handleExportNotionFile = (format: "csv" | "md") => {
    setError(null);
    setNotionStatusMsg(null);
    startTransition(async () => {
      const res = await exportPlannedSessionsForNotion();
      if (!res.ok) {
        setError(res.error);
        return;
      }
      const content = format === "csv" ? res.data.csv : res.data.markdown;
      const mime =
        format === "csv"
          ? "text/csv;charset=utf-8;"
          : "text/markdown;charset=utf-8;";
      const filename =
        format === "csv"
          ? "plan-maestro-notion-calendar.csv"
          : "plan-maestro-notion.md";

      const blob = new Blob([content], { type: mime });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      setNotionStatusMsg(
        `Archivo ${filename} descargado (${res.data.count} bloques con horario de inicio/fin en America/Bogota, entrenamientos 5150, Ciberseguridad e Inglés).`
      );
    });
  };

  const run = (fn: () => Promise<{ ok: boolean; error?: string }>) => {
    setError(null);
    startTransition(async () => {
      const res = await fn();
      if (!res.ok) {
        setError(res.error ?? "Ocurrió un error inesperado.");
        return;
      }
      router.refresh();
    });
  };

  const disconnect = (provider: IntegrationProvider) =>
    run(() => disconnectProvider(provider));

  const copyIcs = async () => {
    if (!props.icsUrl) return;
    try {
      await navigator.clipboard.writeText(props.icsUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("No se pudo copiar. Selecciona el enlace y cópialo manualmente.");
    }
  };

  const flash = props.stravaFlash ? STRAVA_FLASH[props.stravaFlash] : null;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3 border-b border-border pb-4">
        <div className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-primary/20 bg-primary/10 text-primary">
          <Plug className="size-5" />
        </div>
        <div>
          <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            Integraciones
          </h1>
          <p className="text-xs text-muted-foreground sm:text-sm">
            Strava, Google Calendar, Notion y archivos GPX/FIT
          </p>
        </div>
      </div>

      {flash && (
        <Notice ok={flash.ok}>
          <span>{flash.text}</span>
          {props.stravaErrorDetail && (
            <span className="mt-0.5 block font-mono text-[11px] break-words opacity-90">
              Detalle: {props.stravaErrorDetail}
            </span>
          )}
        </Notice>
      )}
      {error && <Notice ok={false}>{error}</Notice>}

      <div className="grid gap-4 md:grid-cols-2">
        <BackupSyncPanel
          supabaseConfigured={Boolean(props.supabaseConfigured)}
          supabaseUrl={props.supabaseUrl ?? null}
        />

        {/* Strava */}
        <Card className="space-y-4 p-4">
          <CardHeader
            icon={RefreshCw}
            title="Strava"
            description="Importa tus últimas 30 actividades (carrera, ciclismo y natación) con sincronización manual."
            connected={props.stravaConnected}
          />

          {!props.stravaConfigured ? (
            <Notice ok={false}>
              <p className="font-medium">Strava no está activado.</p>
              <ol className="mt-1 list-decimal space-y-0.5 pl-4 text-muted-foreground">
                <li>
                  Crea una app en strava.com/settings/api con el dominio de callback de tu app.
                </li>
                <li>
                  Define <code>STRAVA_CLIENT_ID</code>, <code>STRAVA_CLIENT_SECRET</code> y{" "}
                  <code>NEXT_PUBLIC_APP_URL</code> en tu entorno.
                </li>
                <li>
                  URL de retorno: <code className="break-all">{props.callbackUrl}</code>
                </li>
                <li>Reinicia el servidor y vuelve a esta página.</li>
              </ol>
            </Notice>
          ) : (
            <div className="flex flex-wrap items-start gap-2">
              {props.stravaConnected ? (
                <>
                  <SyncStravaButton configured connected />
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={pending}
                    onClick={() => disconnect("strava")}
                    className="text-muted-foreground hover:text-destructive"
                  >
                    <Unplug className="size-4" />
                    <span>Desconectar</span>
                  </Button>
                </>
              ) : (
                <a
                  href="/api/strava/connect"
                  className={buttonVariants({ size: "sm" })}
                >
                  <Plug className="size-4" />
                  <span>Conectar con Strava</span>
                </a>
              )}
            </div>
          )}
        </Card>

        {/* Calendario iPhone / Google (.ics) */}
        <Card className="space-y-4 p-4">
          <CardHeader
            icon={CalendarDays}
            title="Calendario iPhone y Google (.ics)"
            description="Suscribe tu horario maestro (entrenamientos 5150, Ciberseguridad e Inglés en America/Bogota) en el Calendario de tu iPhone o Google Calendar."
            connected={Boolean(props.icsUrl)}
          />

          {props.icsUrl && (
            <div className="flex gap-2">
              <Input
                readOnly
                value={props.icsUrl}
                aria-label="Enlace privado del calendario"
                onFocus={(e) => e.currentTarget.select()}
                className="text-xs"
              />
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={copyIcs}
                aria-label="Copiar enlace"
                title="Copiar enlace"
              >
                {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
              </Button>
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              variant={props.icsUrl ? "outline" : "default"}
              disabled={pending}
              onClick={() => run(generateIcsToken)}
            >
              {pending ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <RefreshCw className="size-4" />
              )}
              <span>{props.icsUrl ? "Regenerar enlace" : "Generar enlace"}</span>
            </Button>
            {props.icsUrl && (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                disabled={pending}
                onClick={() => disconnect("calendar_ics")}
                className="text-muted-foreground hover:text-destructive"
              >
                <Unplug className="size-4" />
                <span>Desactivar</span>
              </Button>
            )}
          </div>

          <ol className="list-decimal space-y-0.5 pl-4 text-xs text-muted-foreground">
            <li>Copia el enlace privado de arriba.</li>
            <li>
              <strong>En iPhone:</strong> abre{" "}
              <em>
                Configuración → Apps → Calendario → Cuentas → Agregar cuenta → Otra → Agregar calendario suscrito
              </em>{" "}
              y pega la URL.
            </li>
            <li>
              <strong>En Google Calendar:</strong> abre{" "}
              <strong>Otros calendarios → Desde URL</strong> y pega el enlace.
            </li>
          </ol>
          {props.icsUrl && !props.appUrl && (
            <Notice ok={false}>
              Define <code>NEXT_PUBLIC_APP_URL</code> para que el enlace sea público.
            </Notice>
          )}
          <p className="text-[11px] text-muted-foreground">
            Google actualiza las suscripciones cada varias horas. Regenerar el enlace invalida el anterior.
          </p>
        </Card>

        {/* Notion */}
        <Card className="space-y-4 p-4">
          <CardHeader
            icon={Plug}
            title="Notion"
            description="Envío unidireccional App → Notion de las sesiones de la semana."
            connected={props.notionConnected}
          />

          {props.notionConnected ? (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  disabled={pending}
                  onClick={handleSyncAllNotion}
                >
                  {pending ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <Send className="size-4" />
                  )}
                  <span>Sincronizar plan completo (8 semanas) a Notion</span>
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={pending}
                  onClick={() => disconnect("notion")}
                  className="text-muted-foreground hover:text-destructive"
                >
                  <Unplug className="size-4" />
                  <span>Desconectar ({props.notionDatabaseId ?? "DB"})</span>
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">
                También puedes sincronizar semana por semana desde el{" "}
                <Link href="/calendar" className="text-primary underline-offset-4 hover:underline">
                  Calendario
                </Link>
                .
              </p>
            </div>
          ) : (
            <form
              className="space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                run(async () => {
                  const res = await saveNotionConfig(notionToken, notionDb);
                  if (res.ok) {
                    setNotionToken("");
                    setNotionDb("");
                  }
                  return res;
                });
              }}
            >
              <div className="space-y-1.5">
                <Label htmlFor="notion-token">Token de integración interna</Label>
                <Input
                  id="notion-token"
                  type="password"
                  autoComplete="off"
                  value={notionToken}
                  onChange={(e) => setNotionToken(e.target.value)}
                  placeholder="ntn_… o secret_…"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="notion-db">ID de la base de datos</Label>
                <Input
                  id="notion-db"
                  autoComplete="off"
                  value={notionDb}
                  onChange={(e) => setNotionDb(e.target.value)}
                  placeholder="32 caracteres o URL de la base"
                />
              </div>
              <Button type="submit" size="sm" disabled={pending || !notionToken || !notionDb}>
                {pending ? <Loader2 className="size-4 animate-spin" /> : <Plug className="size-4" />}
                <span>Conectar Notion</span>
              </Button>
            </form>
          )}

          {notionStatusMsg && <Notice ok>{notionStatusMsg}</Notice>}

          <div className="space-y-2 rounded-lg border border-border bg-secondary/35 p-3">
            <p className="text-xs font-semibold text-foreground">
              Exportación directa para Notion / Notion Calendar (sin API token)
            </p>
            <p className="text-[11px] text-muted-foreground">
              Descarga las 8 semanas (`plan-maestro-notion-calendar.csv`) con columnas{" "}
              <code>Name, Date, End Date, Hora, Disciplina, Duración, RPE, Detalle / Rutina, Estado</code>{" "}
              (incluyendo Entrenos 5150, Ciberseguridad e Inglés) listas para importar en Notion con <em>Import → CSV</em> o <em>Markdown</em>, o descárgalo directo desde{" "}
              <a
                href="/plan-maestro-notion-calendar.csv"
                download="plan-maestro-notion-calendar.csv"
                className="font-medium text-primary underline underline-offset-4"
              >
                /plan-maestro-notion-calendar.csv
              </a>
              .
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={pending}
                onClick={() => handleExportNotionFile("csv")}
              >
                <Download className="size-3.5" />
                <span>Descargar CSV (Notion Calendar)</span>
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={pending}
                onClick={() => handleExportNotionFile("md")}
              >
                <FileText className="size-3.5" />
                <span>Descargar Markdown</span>
              </Button>
            </div>
          </div>

          <div className="rounded-lg border border-border bg-muted/30 p-3 text-xs text-muted-foreground">
            <p className="mb-1 font-medium text-foreground">
              Propiedades compatibles en Notion (detección automática):
            </p>
            <ul className="space-y-0.5">
              <li><code>Name</code> o <code>Nombre</code> (título)</li>
              <li><code>Date</code> o <code>Fecha</code> (fecha con hora 06:00 / 18:00)</li>
              <li><code>Hora</code>, <code>Disciplina</code>, <code>Duración</code> / <code>Duración (min)</code>, <code>RPE</code></li>
              <li><code>Detalle / Rutina</code> o <code>Notas</code> (texto + cuerpo de página)</li>
              <li><code>Estado</code> (selección / status)</li>
            </ul>
            <p className="mt-1.5">
              Comparte la base con tu integración desde «Conexiones» en Notion.
            </p>
          </div>
        </Card>

        {/* GPX / FIT */}
        <Card className="space-y-4 p-4">
          <CardHeader
            icon={FileUp}
            title="Archivos GPX / FIT"
            description="Importa actividades de tu reloj o ciclocomputador. No requiere conexión."
            connected
          />
          <Link
            href="/endurance"
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            <FileUp className="size-4" />
            <span>Ir a importar en Resistencia</span>
          </Link>
        </Card>
      </div>
    </div>
  );
}
