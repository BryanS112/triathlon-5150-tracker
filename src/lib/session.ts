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
 * Garantiza que el usuario exista en public.users y public.profiles
 * preservando sus datos previos si ya existen.
 */
export async function ensureMinimumProfile(user: SessionUser): Promise<void> {
  await sql`
    insert into public.users (id, email, password_hash)
    values (${user.id}, ${user.email}, 'single-athlete-local')
    on conflict (id) do nothing
  `;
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
 * Resuelve automáticamente el atleta único local en PostgreSQL (single-athlete)
 * sin requerir cookies ni AUTH_SECRET:
 * - Si ya existe un usuario/perfil en public.users / public.profiles, lo reutiliza
 *   conservando todos sus datos previos.
 * - Si la base está vacía, crea el registro de Brayan Sandoval con sus datos base.
 */
export async function getAuthenticatedUser(): Promise<SessionUser | null> {
  const existing = await sql<SessionUser[]>`
    select u.id, u.email
    from public.users u
    left join public.profiles p on p.id = u.id
    order by (p.id is not null) desc, u.created_at asc
    limit 1
  `;

  if (existing[0]) {
    await ensureMinimumProfile(existing[0]);
    return existing[0];
  }

  const defaultUser: SessionUser = {
    id: DEFAULT_ATHLETE_ID,
    email: DEFAULT_ATHLETE_EMAIL,
  };
  await ensureMinimumProfile(defaultUser);

  const created = await sql<SessionUser[]>`
    select id, email
    from public.users
    order by created_at asc
    limit 1
  `;

  return created[0] ?? defaultUser;
}
