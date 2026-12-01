import os from "node:os";
import * as React from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { sql } from "@/lib/db";
import { getAuthenticatedUser } from "@/lib/session";
import { getAppUrl, isStravaConfigured } from "@/lib/strava";
import { getSupabaseConfig, isSupabaseConfigured } from "@/lib/supabase";
import {
  IntegrationsView,
  type IntegrationsViewProps,
} from "@/components/integrations/IntegrationsView";
import type { IntegrationConnectionSafe } from "@/types/database";

function getPreferredLocalOrigin(): string {
  const configured = getAppUrl();
  if (configured) return configured;

  const nets = os.networkInterfaces();
  const candidates: string[] = [];
  for (const entries of Object.values(nets)) {
    if (!entries) continue;
    for (const net of entries) {
      if (net.family === "IPv4" && !net.internal && net.address) {
        candidates.push(net.address);
      }
    }
  }

  const lanIp =
    candidates.find((ip) => ip.startsWith("192.168.")) ||
    candidates.find((ip) => ip.startsWith("100.")) ||
    candidates.find((ip) => ip.startsWith("10.")) ||
    candidates[0];

  const port = process.env.PORT || "3000";
  return lanIp ? `http://${lanIp}:${port}` : `http://localhost:${port}`;
}

export const metadata: Metadata = {
  title: "Integraciones",
};

function IntegrationsSkeleton() {
  return (
    <div className="space-y-5 animate-pulse">
      <div className="flex items-center gap-3 border-b border-border pb-4">
        <div className="size-10 rounded-xl bg-muted" />
        <div className="space-y-1.5">
          <div className="h-5 w-36 rounded bg-muted" />
          <div className="h-3.5 w-60 rounded bg-muted" />
        </div>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-56 rounded-xl bg-muted/50" />
        ))}
      </div>
    </div>
  );
}

async function IntegrationsContent({
  searchParams,
}: {
  searchParams: Promise<{ strava?: string; error_detail?: string }>;
}) {
  await connection();
  const { strava, error_detail } = await searchParams;

  const appUrl = getPreferredLocalOrigin();
  const supaCfg = getSupabaseConfig();
  const props: IntegrationsViewProps = {
    stravaConfigured: isStravaConfigured(),
    stravaConnected: false,
    stravaFlash: strava ?? null,
    stravaErrorDetail: error_detail ?? null,
    appUrl,
    callbackUrl: `${appUrl}/api/strava/callback`,
    icsUrl: null,
    notionConnected: false,
    notionDatabaseId: null,
    supabaseConfigured: isSupabaseConfigured(),
    supabaseUrl: supaCfg?.url ?? null,
  };

  try {
    const user = await getAuthenticatedUser();
    if (user) {
      const data = await sql<IntegrationConnectionSafe[]>`
        select
          id,
          user_id,
          provider,
          expires_at,
          external_account_id,
          config,
          created_at,
          updated_at
        from public.integration_connections
        where user_id = ${user.id}
      `;

      for (const c of data) {
        if (c.provider === "strava") props.stravaConnected = true;
        if (c.provider === "notion") {
          const dbId = (c.config as { database_id?: string })?.database_id;
          props.notionConnected = true;
          props.notionDatabaseId = dbId ? `…${dbId.slice(-6)}` : null;
        }
        if (c.provider === "calendar_ics") {
          const t = (c.config as { ics_token?: string })?.ics_token;
          if (t) {
            const base = appUrl || "http://localhost:3000";
            props.icsUrl = `${base}/api/calendar/ics?token=${t}`;
          }
        }
      }
    }
  } catch (err) {
    console.error("[integrations] PostgreSQL query error:", err);
  }

  return <IntegrationsView {...props} />;
}

export default function IntegrationsPage({
  searchParams,
}: {
  searchParams: Promise<{ strava?: string; error_detail?: string }>;
}) {
  return (
    <React.Suspense fallback={<IntegrationsSkeleton />}>
      <IntegrationsContent searchParams={searchParams} />
    </React.Suspense>
  );
}
