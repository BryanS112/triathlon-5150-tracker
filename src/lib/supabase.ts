/**
 * Cliente ligero para Supabase REST (PostgREST) con separación estricta:
 * 1. Cliente público (`getSupabaseConfig`): usa clave publicable/anon (`NEXT_PUBLIC_SUPABASE_*`).
 * 2. Cliente autenticado de usuario (`options.accessToken`): envía `apikey` pública +
 *    `Authorization: Bearer <user_jwt>` para que PostgREST evalúe RLS con `auth.uid()`.
 * 3. Cliente privilegiado de servidor (`options.useServiceRole`): exclusivo de servidor
 *    (`SUPABASE_SERVICE_ROLE_KEY` o `SUPABASE_SECRET_KEY`), nunca expuesto al navegador
 *    y nunca con degradación silenciosa a `anon`.
 */

export interface SupabaseConfig {
  url: string;
  key: string;
}

export interface SupabaseRestOptions {
  /** JWT de usuario emitido por Supabase Auth (aplica RLS `authenticated`). */
  accessToken?: string;
  /**
   * Usa clave privilegiada de servidor (`SUPABASE_SERVICE_ROLE_KEY` o `SUPABASE_SECRET_KEY`).
   * Exclusivo de servidor tras validar `getAuthenticatedUser()` y filtrando por `user.id`.
   */
  useServiceRole?: boolean;
}

/**
 * Configuración pública de Supabase (clave anon / publishable).
 * Segura para entorno cliente o servidor sin privilegios.
 */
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

/**
 * Configuración privilegiada de Supabase exclusiva para servidor.
 * Lanza error si se intenta invocar desde el navegador (`typeof window !== "undefined"`).
 */
export function getSupabaseServerConfig(): SupabaseConfig | null {
  if (typeof window !== "undefined") {
    throw new Error(
      "getSupabaseServerConfig() solo puede ejecutarse en el servidor."
    );
  }

  const url = (
    process.env.SUPABASE_URL ||
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    ""
  )
    .trim()
    .replace(/\/+$/, "");
  const key = (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_SECRET_KEY ||
    ""
  ).trim();

  if (!url || !key) return null;
  return { url, key };
}

export function isSupabaseConfigured(): boolean {
  return getSupabaseConfig() !== null;
}

export function isSupabaseServerConfigured(): boolean {
  if (typeof window !== "undefined") return false;
  return getSupabaseServerConfig() !== null;
}

export function shouldUseSupabaseRest(): boolean {
  return Boolean(process.env.VERCEL) && isSupabaseConfigured();
}

function buildSupabaseHeaders(
  apiKey: string,
  extra?: Record<string, string>,
  bearerToken?: string
): HeadersInit {
  const headers: Record<string, string> = {
    apikey: apiKey,
    "Content-Type": "application/json",
    ...extra,
  };

  if (bearerToken) {
    headers.Authorization = `Bearer ${bearerToken}`;
  } else if (apiKey.startsWith("eyJ")) {
    headers.Authorization = `Bearer ${apiKey}`;
  }

  return headers;
}

function resolveRestContext(
  options?: SupabaseRestOptions
):
  | { ok: true; url: string; apiKey: string; bearerToken?: string }
  | { ok: false; error: string } {
  if (options?.accessToken && options?.useServiceRole) {
    return {
      ok: false,
      error:
        "No se puede combinar accessToken de usuario con useServiceRole en la misma petición.",
    };
  }

  if (options?.useServiceRole) {
    if (typeof window !== "undefined") {
      return {
        ok: false,
        error:
          "El modo useServiceRole solo está permitido en código de servidor.",
      };
    }

    const serverCfg = getSupabaseServerConfig();
    if (!serverCfg) {
      return {
        ok: false,
        error:
          "Falta SUPABASE_SERVICE_ROLE_KEY (o SUPABASE_SECRET_KEY) en el entorno de servidor.",
      };
    }

    return {
      ok: true,
      url: serverCfg.url,
      apiKey: serverCfg.key,
    };
  }

  const publicCfg = getSupabaseConfig();
  if (!publicCfg) {
    return { ok: false, error: "Supabase no está configurado en el entorno." };
  }

  const token = options?.accessToken?.trim();
  return {
    ok: true,
    url: publicCfg.url,
    apiKey: publicCfg.key,
    bearerToken: token || undefined,
  };
}

export async function supabaseRestSelect<T = Record<string, unknown>>(
  table: string,
  query = "select=*",
  options?: SupabaseRestOptions
): Promise<{ ok: true; data: T[] } | { ok: false; error: string }> {
  const ctx = resolveRestContext(options);
  if (!ctx.ok) {
    return { ok: false, error: ctx.error };
  }

  try {
    const res = await fetch(`${ctx.url}/rest/v1/${table}?${query}`, {
      method: "GET",
      headers: buildSupabaseHeaders(ctx.apiKey, undefined, ctx.bearerToken),
      cache: "no-store",
      signal: AbortSignal.timeout(6000),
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
  onConflict?: string,
  options?: SupabaseRestOptions
): Promise<{ ok: true; count: number } | { ok: false; error: string }> {
  const ctx = resolveRestContext(options);
  if (!ctx.ok) {
    return { ok: false, error: ctx.error };
  }
  if (rows.length === 0) {
    return { ok: true, count: 0 };
  }

  try {
    const qs = onConflict ? `?on_conflict=${encodeURIComponent(onConflict)}` : "";
    const res = await fetch(`${ctx.url}/rest/v1/${table}${qs}`, {
      method: "POST",
      headers: buildSupabaseHeaders(
        ctx.apiKey,
        { Prefer: "resolution=merge-duplicates,return=minimal" },
        ctx.bearerToken
      ),
      body: JSON.stringify(rows),
      signal: AbortSignal.timeout(8000),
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

export async function supabaseRestInsertReturn<
  TRow = Record<string, unknown>,
>(
  table: string,
  payload: Record<string, unknown> | Record<string, unknown>[],
  onConflict?: string,
  options?: SupabaseRestOptions
): Promise<{ ok: true; data: TRow[] } | { ok: false; error: string }> {
  const ctx = resolveRestContext(options);
  if (!ctx.ok) {
    return { ok: false, error: ctx.error };
  }

  try {
    const qs = onConflict ? `?on_conflict=${encodeURIComponent(onConflict)}` : "";
    const prefer = onConflict
      ? "resolution=merge-duplicates,return=representation"
      : "return=representation";

    const res = await fetch(`${ctx.url}/rest/v1/${table}${qs}`, {
      method: "POST",
      headers: buildSupabaseHeaders(
        ctx.apiKey,
        { Prefer: prefer },
        ctx.bearerToken
      ),
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(8000),
    });

    if (!res.ok) {
      const msg = await res.text();
      return {
        ok: false,
        error: `Supabase insert ${table} (${res.status}): ${msg.slice(0, 220)}`,
      };
    }

    const data = (await res.json()) as TRow[];
    return { ok: true, data };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : `Error insertando en ${table} (Supabase).`,
    };
  }
}

export async function supabaseRestUpdateReturn<
  TRow = Record<string, unknown>,
>(
  table: string,
  filterQuery: string,
  patch: Record<string, unknown>,
  options?: SupabaseRestOptions
): Promise<{ ok: true; data: TRow[] } | { ok: false; error: string }> {
  const ctx = resolveRestContext(options);
  if (!ctx.ok) {
    return { ok: false, error: ctx.error };
  }

  try {
    const res = await fetch(`${ctx.url}/rest/v1/${table}?${filterQuery}`, {
      method: "PATCH",
      headers: buildSupabaseHeaders(
        ctx.apiKey,
        { Prefer: "return=representation" },
        ctx.bearerToken
      ),
      body: JSON.stringify(patch),
      signal: AbortSignal.timeout(8000),
    });

    if (!res.ok) {
      const msg = await res.text();
      return {
        ok: false,
        error: `Supabase update ${table} (${res.status}): ${msg.slice(0, 220)}`,
      };
    }

    const data = (await res.json()) as TRow[];
    return { ok: true, data };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : `Error actualizando ${table} (Supabase).`,
    };
  }
}

export async function supabaseRestDeleteReturn<
  TRow = Record<string, unknown>,
>(
  table: string,
  filterQuery: string,
  options?: SupabaseRestOptions
): Promise<{ ok: true; data: TRow[] } | { ok: false; error: string }> {
  const ctx = resolveRestContext(options);
  if (!ctx.ok) {
    return { ok: false, error: ctx.error };
  }

  try {
    const res = await fetch(`${ctx.url}/rest/v1/${table}?${filterQuery}`, {
      method: "DELETE",
      headers: buildSupabaseHeaders(
        ctx.apiKey,
        { Prefer: "return=representation" },
        ctx.bearerToken
      ),
      signal: AbortSignal.timeout(8000),
    });

    if (!res.ok) {
      const msg = await res.text();
      return {
        ok: false,
        error: `Supabase delete ${table} (${res.status}): ${msg.slice(0, 220)}`,
      };
    }

    const data = (await res.json()) as TRow[];
    return { ok: true, data };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : `Error eliminando en ${table} (Supabase).`,
    };
  }
}
