import * as React from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { sql } from "@/lib/db";
import { getAuthenticatedUser } from "@/lib/session";
import { shouldUseSupabaseRest, supabaseRestSelect } from "@/lib/supabase";
import { ZonesView } from "@/components/zones/ZonesView";
import type { Profile, TrainingZone } from "@/types/database";

export const metadata: Metadata = {
  title: "Perfil y Zonas",
};

function ZonesSkeleton() {
  return (
    <div className="space-y-5 animate-pulse">
      <div className="flex items-center gap-3 border-b border-border pb-4">
        <div className="size-10 rounded-xl bg-muted" />
        <div className="space-y-1.5">
          <div className="h-5 w-40 rounded bg-muted" />
          <div className="h-3.5 w-64 rounded bg-muted" />
        </div>
      </div>
      <div className="h-64 rounded-xl bg-muted/50" />
      <div className="h-96 rounded-xl bg-muted/40" />
    </div>
  );
}

async function ZonesContent() {
  await connection();

  let profile: Profile | null = null;
  let zones: TrainingZone[] = [];
  let weights: Array<{ log_date: string; weight_kg: number }> = [];

  try {
    const user = await getAuthenticatedUser();
    if (user) {
      if (shouldUseSupabaseRest()) {
        const serverOpts = { useServiceRole: true } as const;
        const [pRes, zRes, wRes] = await Promise.all([
          supabaseRestSelect<Profile>(
            "profiles",
            `select=*&id=eq.${user.id}&limit=1`,
            serverOpts
          ),
          supabaseRestSelect<TrainingZone>(
            "training_zones",
            `select=*&user_id=eq.${user.id}`,
            serverOpts
          ),
          supabaseRestSelect<{ log_date: string; weight_kg: number | null }>(
            "daily_wellness",
            `select=log_date,weight_kg&user_id=eq.${user.id}&weight_kg=not.is.null&order=log_date.desc&limit=6`,
            serverOpts
          ),
        ]);
        profile = pRes.ok ? pRes.data[0] ?? null : null;
        zones = zRes.ok ? zRes.data : [];
        weights = (wRes.ok ? wRes.data : [])
          .filter((w) => w.weight_kg !== null)
          .map((w) => ({ log_date: w.log_date, weight_kg: Number(w.weight_kg) }));
      } else {
        const [profileRows, zonesRows, weightsRows] = await Promise.all([
          sql<Profile[]>`
            select *
            from public.profiles
            where id = ${user.id}
            limit 1
          `,
          sql<TrainingZone[]>`
            select *
            from public.training_zones
            where user_id = ${user.id}
          `,
          sql<{ log_date: string; weight_kg: number | null }[]>`
            select log_date, weight_kg
            from public.daily_wellness
            where user_id = ${user.id}
              and weight_kg is not null
            order by log_date desc
            limit 6
          `,
        ]);

        profile = profileRows[0] ?? null;
        zones = zonesRows;
        weights = weightsRows
          .filter((w) => w.weight_kg !== null)
          .map((w) => ({ log_date: w.log_date, weight_kg: Number(w.weight_kg) }));
      }
    }
  } catch (err) {
    console.error("[zones] PostgreSQL query error:", err);
  }

  return <ZonesView profile={profile} zones={zones} recentWeights={weights} />;
}

export default function ZonesPage() {
  return (
    <React.Suspense fallback={<ZonesSkeleton />}>
      <ZonesContent />
    </React.Suspense>
  );
}
