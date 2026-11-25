import { SignJWT, jwtVerify } from "jose";
import { cookies, headers } from "next/headers";
import { sql } from "@/lib/db";

export const SESSION_COOKIE_NAME = "triathlon_5150_session";
const SESSION_MAX_AGE_SEC = 60 * 60 * 24 * 30; // 30 días

export interface SessionUser {
  id: string;
  email: string;
}

function getSecretKey(): Uint8Array {
  const secret =
    process.env.AUTH_SECRET ||
    "triathlon-5150-local-dev-secret-key-min-32-bytes";
  return new TextEncoder().encode(secret);
}

export async function signSessionToken(user: SessionUser): Promise<string> {
  return await new SignJWT({ email: user.email })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(user.id)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_MAX_AGE_SEC}s`)
    .sign(getSecretKey());
}

export async function verifySessionToken(
  token: string
): Promise<SessionUser | null> {
  try {
    const { payload } = await jwtVerify(token, getSecretKey());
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

async function isHttpsRequest(): Promise<boolean> {
  try {
    const reqHeaders = await headers();
    const forwardedProto = reqHeaders.get("x-forwarded-proto") ?? "";
    const origin = reqHeaders.get("origin") ?? "";
    const referer = reqHeaders.get("referer") ?? "";
    return (
      forwardedProto.toLowerCase() === "https" ||
      origin.startsWith("https://") ||
      referer.startsWith("https://")
    );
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

/**
 * Garantiza que el usuario de la sesión exista en public.users y public.profiles
 * para evitar violaciones de clave foránea tras reiniciar el contenedor o volumen.
 */
export async function ensureMinimumProfile(user: SessionUser): Promise<void> {
  await sql`
    insert into public.users (id, email, password_hash)
    values (${user.id}, ${user.email}, 'session-placeholder')
    on conflict (id) do nothing
  `;
  await sql`
    insert into public.profiles (id)
    values (${user.id})
    on conflict (id) do nothing
  `;
}

/**
 * Obtiene el usuario autenticado y garantiza su fila mínima en public.profiles.
 */
export async function getAuthenticatedUser(): Promise<SessionUser | null> {
  const user = await getSessionUser();
  if (!user) return null;
  await ensureMinimumProfile(user);
  return user;
}
