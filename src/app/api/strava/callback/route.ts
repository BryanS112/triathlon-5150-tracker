import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { getAppUrl, isStravaConfigured, STRAVA_TOKEN_URL } from "@/lib/strava";

export async function GET(request: NextRequest) {
  const base = getAppUrl() || request.nextUrl.origin;
  const done = (status: string, detail?: string | null) => {
    const url = new URL(`${base}/integrations`);
    url.searchParams.set("strava", status);
    if (detail) {
      url.searchParams.set("error_detail", detail);
    }
    const res = NextResponse.redirect(url.toString());
    res.cookies.delete("strava_oauth_state");
    return res;
  };

  if (!isStravaConfigured()) return done("not_configured");

  const params = request.nextUrl.searchParams;
  const code = params.get("code");
  const state = params.get("state");
  const expected = request.cookies.get("strava_oauth_state")?.value;

  if (params.get("error") || !code) return done("denied");
  if (!state || !expected || state !== expected) return done("invalid_state");

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.redirect(`${base}/login`);

  const tokenRes = await fetch(STRAVA_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: process.env.STRAVA_CLIENT_ID as string,
      client_secret: process.env.STRAVA_CLIENT_SECRET as string,
      code,
      grant_type: "authorization_code",
    }),
    cache: "no-store",
  });
  if (!tokenRes.ok) {
    const errText = await tokenRes.text().catch(() => "");
    console.error("[strava/callback] Strava token exchange failed:", tokenRes.status, errText);
    return done("token_error", `HTTP ${tokenRes.status} ${errText}`.trim());
  }

  const tokens = (await tokenRes.json()) as {
    access_token: string;
    refresh_token: string;
    expires_at: number;
    athlete?: { id: number };
  };

  const admin = createAdminClient();

  // 1. Asegura que exista la fila mínima en public.profiles (FK user_id -> profiles.id)
  const { error: profileError } = await supabase
    .from("profiles")
    .upsert({ id: user.id }, { onConflict: "id", ignoreDuplicates: true });

  if (profileError) {
    console.error("[strava/callback] profiles upsert warning:", profileError);
    if (admin) {
      await admin
        .from("profiles")
        .upsert({ id: user.id }, { onConflict: "id", ignoreDuplicates: true });
    }
  }

  // 2. Guarda los tokens de Strava en public.integration_connections
  const payload = {
    user_id: user.id,
    provider: "strava" as const,
    access_token: tokens.access_token,
    refresh_token: tokens.refresh_token,
    expires_at: new Date(tokens.expires_at * 1000).toISOString(),
    external_account_id: tokens.athlete?.id ? String(tokens.athlete.id) : null,
    updated_at: new Date().toISOString(),
  };

  let { error } = await supabase
    .from("integration_connections")
    .upsert(payload, { onConflict: "user_id,provider" });

  // Fallback si upsert falla por políticas separadas de INSERT/UPDATE
  if (error) {
    const { data: existingConn } = await supabase
      .from("integration_connections")
      .select("id")
      .eq("user_id", user.id)
      .eq("provider", "strava")
      .maybeSingle();

    if (existingConn?.id) {
      const upd = await supabase
        .from("integration_connections")
        .update({
          access_token: payload.access_token,
          refresh_token: payload.refresh_token,
          expires_at: payload.expires_at,
          external_account_id: payload.external_account_id,
          updated_at: payload.updated_at,
        })
        .eq("id", existingConn.id);
      if (!upd.error) error = null;
    } else {
      const ins = await supabase
        .from("integration_connections")
        .insert(payload);
      if (!ins.error) error = null;
    }
  }

  // Fallback con admin client si está configurado y RLS bloqueó el guardado
  if (error && admin) {
    const adminRes = await admin
      .from("integration_connections")
      .upsert(payload, { onConflict: "user_id,provider" });
    if (!adminRes.error) {
      error = null;
    }
  }

  if (error) {
    console.error("[strava/callback] integration_connections save error:", error);
    const detail = profileError
      ? `${error.message} (profiles: ${profileError.message})`
      : error.message;
    return done("save_error", detail);
  }

  return done("connected");
}
