/**
 * Cliente ligero para Supabase REST (PostgREST) compatible con:
 * - Claves publicables modernas (`sb_publishable_...`, solo cabecera `apikey`)
 * - Claves JWT heredadas (`eyJ...`, cabeceras `apikey` + `Authorization: Bearer`)
 *
 * Funciona tanto en Server Components / Route Handlers como en el navegador,
 * sin dependencias externas adicionales.
 */

export interface SupabaseConfig {
  url: string;
  key: string;
}

export function getSupabaseConfig(): SupabaseConfig | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim().replace(/\/+$/, "");
  const key = (
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    ""
  ).trim();

  if (!url || !key) return null;
  return { url, key };
}

export function isSupabaseConfigured(): boolean {
  return getSupabaseConfig() !== null;
}

function buildSupabaseHeaders(
  key: string,
  extra?: Record<string, string>
): HeadersInit {
  const headers: Record<string, string> = {
    apikey: key,
    "Content-Type": "application/json",
    ...extra,
  };

  // Las claves sb_publishable_ / sb_secret_ NO son JWT: enviarlas en Authorization
  // produce HTTP 401. Solo añadimos Authorization para claves JWT heredadas (eyJ...).
  if (key.startsWith("eyJ")) {
    headers.Authorization = `Bearer ${key}`;
  }

  return headers;
}

export async function supabaseRestSelect<T = Record<string, unknown>>(
  table: string,
  query = "select=*"
): Promise<{ ok: true; data: T[] } | { ok: false; error: string }> {
  const cfg = getSupabaseConfig();
  if (!cfg) {
    return { ok: false, error: "Supabase no está configurado en el entorno." };
  }

  try {
    const res = await fetch(`${cfg.url}/rest/v1/${table}?${query}`, {
      method: "GET",
      headers: buildSupabaseHeaders(cfg.key),
      cache: "no-store",
    });

    if (!res.ok) {
      const msg = await res.text();
      return {
        ok: false,
        error: `Supabase (${res.status}): ${msg.slice(0, 220)}`,
      };
    }

    const data = (await res.json()) as T[];
    return { ok: true, data };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : "No fue posible conectar con Supabase.",
    };
  }
}

export async function supabaseRestUpsert<T extends Record<string, unknown>>(
  table: string,
  rows: T[],
  onConflict?: string
): Promise<{ ok: true; count: number } | { ok: false; error: string }> {
  const cfg = getSupabaseConfig();
  if (!cfg) {
    return { ok: false, error: "Supabase no está configurado en el entorno." };
  }
  if (rows.length === 0) {
    return { ok: true, count: 0 };
  }

  try {
    const qs = onConflict ? `?on_conflict=${encodeURIComponent(onConflict)}` : "";
    const res = await fetch(`${cfg.url}/rest/v1/${table}${qs}`, {
      method: "POST",
      headers: buildSupabaseHeaders(cfg.key, {
        Prefer: "resolution=merge-duplicates,return=minimal",
      }),
      body: JSON.stringify(rows),
    });

    if (!res.ok) {
      const msg = await res.text();
      return {
        ok: false,
        error: `Supabase upsert ${table} (${res.status}): ${msg.slice(0, 220)}`,
      };
    }

    return { ok: true, count: rows.length };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : `Error sincronizando ${table} con Supabase.`,
    };
  }
}
