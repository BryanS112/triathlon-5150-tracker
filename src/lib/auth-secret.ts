import type { NextRequest } from "next/server";

export const SESSION_COOKIE_NAME = "triathlon_5150_session";
const MIN_SECRET_LENGTH = 32;

const globalForAuth = globalThis as unknown as {
  __triathlonDevSecret?: Uint8Array;
};

/**
 * Obtiene la clave secreta para firmar/verificar JWT (HS256).
 * - Exige un AUTH_SECRET de al menos 32 caracteres.
 * - En producción falla de forma explícita si AUTH_SECRET no está definido.
 * - En desarrollo sin AUTH_SECRET genera una clave aleatoria efímera en memoria
 *   (nunca usa una cadena débil hardcodeada).
 */
export function getAuthSecretKey(): Uint8Array {
  const secret = process.env.AUTH_SECRET?.trim();

  if (secret && secret.length >= MIN_SECRET_LENGTH) {
    return new TextEncoder().encode(secret);
  }

  if (secret && secret.length < MIN_SECRET_LENGTH) {
    throw new Error(
      "Configuración de seguridad inválida: AUTH_SECRET debe tener al menos 32 caracteres."
    );
  }

  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "AUTH_SECRET es obligatorio en producción y debe tener al menos 32 caracteres."
    );
  }

  if (!globalForAuth.__triathlonDevSecret) {
    const bytes = new Uint8Array(32);
    crypto.getRandomValues(bytes);
    globalForAuth.__triathlonDevSecret = bytes;
  }

  return globalForAuth.__triathlonDevSecret;
}

/**
 * Determina si una petición NextRequest viaja sobre HTTPS real.
 * Compatible con acceso local HTTP en LAN / Tailscale (iPhone Safari) y proxies HTTPS.
 */
export function isNextRequestHttps(request: NextRequest): boolean {
  const forwardedProto =
    request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim().toLowerCase() ?? "";
  if (forwardedProto === "https") return true;
  if (forwardedProto === "http") return false;

  if (request.nextUrl.protocol === "https:") return true;

  const origin = request.headers.get("origin") ?? "";
  const referer = request.headers.get("referer") ?? "";
  return origin.startsWith("https://") || referer.startsWith("https://");
}
