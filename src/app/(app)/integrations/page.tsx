import * as React from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getAppUrl, isStravaConfigured } from "@/lib/strava";
import {
  IntegrationsView,
  type IntegrationsViewProps,
} from "@/components/integrations/IntegrationsView";
import type { IntegrationConnectionSafe } from "@/types/database";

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

  const appUrl = getAppUrl();
  const props: IntegrationsViewProps = {
    stravaConfigured: isStravaConfigured(),
    stravaConnected: false,
    stravaFlash: strava ?? null,
    stravaErrorDetail: error_detail ?? null,
    appUrl,
    callbackUrl: `${appUrl || "https://tu-dominio"}/api/strava/callback`,
    icsUrl: null,
    notionConnected: false,
    notionDatabaseId: null,
  };

  if (
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  ) {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (user) {
      // Se excluyen access_token y refresh_token: nunca llegan al cliente
      const { data } = await supabase
        .from("integration_connections")
        .select(
          "id, user_id, provider, expires_at, external_account_id, config, created_at, updated_at"
        )
        .eq("user_id", user.id);

      for (const c of (data as IntegrationConnectionSafe[] | null) ?? []) {
        if (c.provider === "strava") props.stravaConnected = true;
        if (c.provider === "notion") {
          const dbId = (c.config as { database_id?: string }).database_id;
          props.notionConnected = true;
          props.notionDatabaseId = dbId ? `…${dbId.slice(-6)}` : null;
        }
        if (c.provider === "calendar_ics") {
          const t = (c.config as { ics_token?: string }).ics_token;
          if (t) props.icsUrl = `${appUrl}/api/calendar/ics?token=${t}`;
        }
      }
    }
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
