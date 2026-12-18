import { cookies, headers } from "next/headers";
import { sql } from "@/lib/db";
import {
  SESSION_COOKIE_NAME,
  SESSION_MAX_AGE_SEC,
  signSessionToken,
  verifySessionToken,
  type SessionUser,
} from "@/lib/session-token";

export {
  SESSION_COOKIE_NAME,
  signSessionToken,
  verifySessionToken,
  type SessionUser,
};

export async function isHttpsRequest(): Promise<boolean> {
  try {
    const reqHeaders = await headers();
    const forwardedProto =
      reqHeaders.get("x-forwarded-proto")?.split(",")[0]?.trim().toLowerCase() ?? "";
    if (forwardedProto === "https") return true;
    if (forwardedProto === "http") return false;
    const origin = reqHeaders.get("origin") ?? "";
    const referer = reqHeaders.get("referer") ?? "";
    return origin.startsWith("https://") || referer.startsWith("https://");
  } catch {
    return false;
  }
}

export async function setSessionCookie(user: SessionUser): Promise<void> {
  const token = await signSessionToken(user);
  const cookieStore = await cookies();
  const isHttps = await isHttpsRequest();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: isHttps,
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE_SEC,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;
  return await verifySessionToken(token);
}

const DEFAULT_ATHLETE_ID = "79a278d0-9e03-4a2f-96d8-1ad917f13ccf";
const DEFAULT_ATHLETE_EMAIL = "brayan.sandoval@local.5150";
const DEFAULT_ATHLETE_NAME = "Brayan Sandoval";
const DEFAULT_RACE_NAME = "5150 Cartagena";
const DEFAULT_RACE_DATE = "2027-09-05";
const DEFAULT_HEIGHT_CM = 170;
const DEFAULT_WEIGHT_KG = 68;

/**
 * Garantiza que el usuario exista en public.users (si la tabla existe, ej. PostgreSQL local)
 * y en public.profiles, preservando sus datos previos si ya existen.
 */
export async function ensureMinimumProfile(user: SessionUser): Promise<void> {
  const [{ has_users }] = await sql<{ has_users: boolean }[]>`
    select (to_regclass('public.users') is not null) as has_users
  `;

  if (has_users) {
    await sql`
      insert into public.users (id, email, password_hash)
      values (${user.id}, ${user.email}, 'single-athlete-local')
      on conflict (id) do nothing
    `;
  }

  await sql`
    insert into public.profiles (
      id,
      full_name,
      target_race_name,
      target_race_date,
      height_cm,
      weight_kg
    )
    values (
      ${user.id},
      ${DEFAULT_ATHLETE_NAME},
      ${DEFAULT_RACE_NAME},
      ${DEFAULT_RACE_DATE},
      ${DEFAULT_HEIGHT_CM},
      ${DEFAULT_WEIGHT_KG}
    )
    on conflict (id) do nothing
  `;
  await sql`
    update public.profiles
    set full_name = ${DEFAULT_ATHLETE_NAME}
    where id = ${user.id}
      and (full_name is null or btrim(full_name) = '')
  `;
}

/**
 * Opt-in estrictamente local (triple candado):
 * - Solo activo si NODE_ENV === "development" (nunca en production ni test)
 * - Nunca activo en Vercel (ni preview ni producción)
 * - Requiere ALLOW_LOCAL_DEV_AUTH_BYPASS=true explícitamente en .env.local
 */
export function isLocalDevAuthBypassEnabled(): boolean {
  return (
    process.env.NODE_ENV === "development" &&
    !process.env.VERCEL &&
    process.env.ALLOW_LOCAL_DEV_AUTH_BYPASS === "true"
  );
}

async function resolveLocalDevUser(): Promise<SessionUser | null> {
  try {
    const existingProfile = await sql<{ id: string }[]>`
      select p.id
      from public.profiles p
      order by (coalesce(p.full_name, '') ilike '%Brayan%') desc, p.created_at asc
      limit 1
    `;
    if (existingProfile[0]) {
      return {
        id: existingProfile[0].id,
        email: DEFAULT_ATHLETE_EMAIL,
      };
    }

    const defaultUser: SessionUser = {
      id: DEFAULT_ATHLETE_ID,
      email: DEFAULT_ATHLETE_EMAIL,
    };
    await ensureMinimumProfile(defaultUser);
    return defaultUser;
  } catch {
    return null;
  }
}

/**
 * Valida la sesión JWT real desde la cookie HttpOnly (`getSessionUser`).
 * Devuelve `null` si no existe sesión válida.
 * En producción jamás realiza fallback a un atleta fijo.
 */
export async function getAuthenticatedUser(): Promise<SessionUser | null> {
  const sessionUser = await getSessionUser();
  if (sessionUser) {
    return sessionUser;
  }

  if (isLocalDevAuthBypassEnabled()) {
    return await resolveLocalDevUser();
  }

  return null;
}
