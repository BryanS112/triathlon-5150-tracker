import { SignJWT, jwtVerify } from "jose";
import { cookies, headers } from "next/headers";
import {
  getAuthSecretKey,
  SESSION_COOKIE_NAME,
} from "@/lib/auth-secret";
import { sql } from "@/lib/db";

export { SESSION_COOKIE_NAME };
const SESSION_MAX_AGE_SEC = 60 * 60 * 24 * 30; // 30 días

export interface SessionUser {
  id: string;
  email: string;
}

export async function signSessionToken(user: SessionUser): Promise<string> {
  return await new SignJWT({ email: user.email })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(user.id)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_MAX_AGE_SEC}s`)
    .sign(getAuthSecretKey());
}

export async function verifySessionToken(
  token: string
): Promise<SessionUser | null> {
  try {
    const { payload } = await jwtVerify(token, getAuthSecretKey());
    if (typeof payload.sub !== "string" || typeof payload.email !== "string") {
      return null;
    }
    return {
      id: payload.sub,
      email: payload.email,
    };
  } catch {
    return null;
  }
}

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

const DEFAULT_ATHLETE_ID = "00000000-0000-4000-8000-000000005150";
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

const ATHLETE_CACHE_TTL_MS = 5 * 60 * 1000;
let cachedAthlete: { user: SessionUser; expiresAt: number } | null = null;
let inflightResolve: Promise<SessionUser | null> | null = null;

async function resolveAuthenticatedUserUncached(): Promise<SessionUser | null> {
  const existingProfile = await sql<{ id: string }[]>`
    select
      p.id,
      (
        coalesce((select count(*)::int from public.planned_sessions s where s.user_id = p.id), 0) +
        coalesce((select count(*)::int from public.completed_activities a where a.user_id = p.id), 0)
      ) as total_records
    from public.profiles p
    order by
      total_records desc,
      (coalesce(p.full_name, '') ilike '%Brayan%') desc,
      p.created_at asc
    limit 1
  `;

  if (existingProfile[0]) {
    const resolved: SessionUser = {
      id: existingProfile[0].id,
      email: DEFAULT_ATHLETE_EMAIL,
    };
    await ensureMinimumProfile(resolved);
    return resolved;
  }

  const [{ has_users }] = await sql<{ has_users: boolean }[]>`
    select (to_regclass('public.users') is not null) as has_users
  `;

  if (has_users) {
    const existingUser = await sql<SessionUser[]>`
      select id, email
      from public.users
      order by created_at asc
      limit 1
    `;
    if (existingUser[0]) {
      await ensureMinimumProfile(existingUser[0]);
      return existingUser[0];
    }
  }

  const defaultUser: SessionUser = {
    id: DEFAULT_ATHLETE_ID,
    email: DEFAULT_ATHLETE_EMAIL,
  };
  await ensureMinimumProfile(defaultUser);
  return defaultUser;
}

/**
 * Resuelve automáticamente el atleta único (compatible con PostgreSQL local y Supabase),
 * deduplicando llamadas concurrentes y cacheando el perfil resuelto para no saturar
 * el pool de conexiones de Supabase durante el prefetch paralelo de rutas.
 */
export async function getAuthenticatedUser(): Promise<SessionUser | null> {
  const now = Date.now();
  if (cachedAthlete && cachedAthlete.expiresAt > now) {
    return cachedAthlete.user;
  }

  if (!inflightResolve) {
    inflightResolve = resolveAuthenticatedUserUncached()
      .then((user) => {
        if (user) {
          cachedAthlete = { user, expiresAt: Date.now() + ATHLETE_CACHE_TTL_MS };
        }
        return user;
      })
      .finally(() => {
        inflightResolve = null;
      });
  }

  return inflightResolve;
}
