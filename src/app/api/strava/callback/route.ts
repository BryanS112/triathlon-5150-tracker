import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getAppUrl, isStravaConfigured, STRAVA_TOKEN_URL } from "@/lib/strava";

export async function GET(request: NextRequest) {
  const base = getAppUrl() || request.nextUrl.origin;
  const done = (status: string) => {
    const res = NextResponse.redirect(`${base}/integrations?strava=${status}`);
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
  if (!tokenRes.ok) return done("token_error");

  const tokens = (await tokenRes.json()) as {
    access_token: string;
    refresh_token: string;
    expires_at: number;
    athlete?: { id: number };
  };

  await supabase
    .from("profiles")
    .upsert({ id: user.id }, { onConflict: "id", ignoreDuplicates: true });

  const { error } = await supabase.from("integration_connections").upsert(
    {
      user_id: user.id,
      provider: "strava",
      access_token: tokens.access_token,
      refresh_token: tokens.refresh_token,
      expires_at: new Date(tokens.expires_at * 1000).toISOString(),
      external_account_id: tokens.athlete?.id ? String(tokens.athlete.id) : null,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id,provider" }
  );

  return done(error ? "save_error" : "connected");
}
