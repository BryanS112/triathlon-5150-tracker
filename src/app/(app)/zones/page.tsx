import * as React from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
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

  if (
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  ) {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (user) {
      const [profileRes, zonesRes, weightsRes] = await Promise.all([
        supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
        supabase.from("training_zones").select("*").eq("user_id", user.id),
        supabase
          .from("daily_wellness")
          .select("log_date, weight_kg")
          .eq("user_id", user.id)
          .not("weight_kg", "is", null)
          .order("log_date", { ascending: false })
          .limit(6),
      ]);
      profile = (profileRes.data as Profile | null) ?? null;
      zones = (zonesRes.data as TrainingZone[] | null) ?? [];
      weights = ((weightsRes.data as Array<{ log_date: string; weight_kg: number | null }> | null) ?? [])
        .filter((w) => w.weight_kg !== null)
        .map((w) => ({ log_date: w.log_date, weight_kg: Number(w.weight_kg) }));
    }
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
