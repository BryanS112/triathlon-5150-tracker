import { SignJWT, jwtVerify } from "jose";
import { getAuthSecretKey, SESSION_COOKIE_NAME } from "@/lib/auth-secret";

export { SESSION_COOKIE_NAME };
export const SESSION_MAX_AGE_SEC = 60 * 60 * 24 * 30; // 30 días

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
  if (!token || typeof token !== "string") return null;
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
