import { sql } from "@/lib/db";

export const STRAVA_TOKEN_URL = "https://www.strava.com/oauth/token";

export function isStravaConfigured(): boolean {
  return Boolean(
    process.env.STRAVA_CLIENT_ID && process.env.STRAVA_CLIENT_SECRET
  );
}

export function getAppUrl(): string {
  return (process.env.NEXT_PUBLIC_APP_URL ?? "").replace(/\/+$/, "");
}

interface StravaTokenResponse {
  access_token: string;
  refresh_token: string;
  expires_at: number; // epoch s
  athlete?: { id: number };
}

interface StravaConnectionRow {
  access_token: string | null;
  refresh_token: string | null;
  expires_at: string | null;
}

/**
 * Devuelve un access_token válido; lo renueva si expira en <60 s.
 * SOLO servidor: los tokens nunca salen de aquí.
 */
export async function getValidStravaToken(
  userId: string
): Promise<{ ok: true; token: string } | { ok: false; error: string }> {
  if (!isStravaConfigured()) {
    return {
      ok: false,
      error:
        "Strava no está configurado. Define STRAVA_CLIENT_ID y STRAVA_CLIENT_SECRET.",
    };
  }

  const rows = await sql<StravaConnectionRow[]>`
    select access_token, refresh_token, expires_at
    from public.integration_connections
    where user_id = ${userId} and provider = 'strava'
    limit 1
  `;
  const row = rows[0];

  if (!row?.access_token || !row.refresh_token) {
    return { ok: false, error: "Strava no está conectado." };
  }

  const expiresMs = row.expires_at ? new Date(row.expires_at).getTime() : 0;
  if (expiresMs - Date.now() > 60_000) {
    return { ok: true, token: row.access_token };
  }

  const res = await fetch(STRAVA_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: process.env.STRAVA_CLIENT_ID as string,
      client_secret: process.env.STRAVA_CLIENT_SECRET as string,
      grant_type: "refresh_token",
      refresh_token: row.refresh_token,
    }),
    cache: "no-store",
  });

  if (!res.ok) {
    return {
      ok: false,
      error: "No se pudo renovar la sesión de Strava. Vuelve a conectarla.",
    };
  }

  const tokens = (await res.json()) as StravaTokenResponse;
  const expiresAtIso = new Date(tokens.expires_at * 1000).toISOString();

  await sql`
    update public.integration_connections
    set
      access_token = ${tokens.access_token},
      refresh_token = ${tokens.refresh_token},
      expires_at = ${expiresAtIso},
      updated_at = now()
    where user_id = ${userId} and provider = 'strava'
  `;

  return { ok: true, token: tokens.access_token };
}
