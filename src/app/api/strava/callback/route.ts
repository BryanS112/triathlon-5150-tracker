import { NextResponse, type NextRequest } from "next/server";
import { sql } from "@/lib/db";
import { getAuthenticatedUser } from "@/lib/session";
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

  const user = await getAuthenticatedUser();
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

  try {
    const expiresAtIso = new Date(tokens.expires_at * 1000).toISOString();
    const externalAccountId = tokens.athlete?.id
      ? String(tokens.athlete.id)
      : null;

    await sql`
      insert into public.profiles (id)
      values (${user.id})
      on conflict (id) do nothing
    `;

    await sql`
      insert into public.integration_connections (
        user_id,
        provider,
        access_token,
        refresh_token,
        expires_at,
        external_account_id,
        updated_at
      )
      values (
        ${user.id},
        'strava',
        ${tokens.access_token},
        ${tokens.refresh_token},
        ${expiresAtIso},
        ${externalAccountId},
        now()
      )
      on conflict (user_id, provider) do update set
        access_token = excluded.access_token,
        refresh_token = excluded.refresh_token,
        expires_at = excluded.expires_at,
        external_account_id = excluded.external_account_id,
        updated_at = now()
    `;

    return done("connected");
  } catch (err) {
    console.error("[strava/callback] integration_connections save error:", err);
    const detail =
      err instanceof Error ? err.message : "Error desconocido en PostgreSQL.";
    return done("save_error", detail);
  }
}
