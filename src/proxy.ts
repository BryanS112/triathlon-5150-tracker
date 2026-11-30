import { jwtVerify } from "jose";
import { NextResponse, type NextRequest } from "next/server";
import {
  getAuthSecretKey,
  SESSION_COOKIE_NAME,
} from "@/lib/auth-secret";

async function hasValidSession(request: NextRequest): Promise<boolean> {
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return false;
  try {
    const { payload } = await jwtVerify(token, getAuthSecretKey());
    return typeof payload.sub === "string" && typeof payload.email === "string";
  } catch {
    return false;
  }
}

function withSecurityHeaders(response: NextResponse): NextResponse {
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  return response;
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const isPublicAssetOrFeed =
    pathname.startsWith("/api/calendar/ics") ||
    pathname.startsWith("/manifest.webmanifest") ||
    pathname.startsWith("/icon") ||
    pathname.startsWith("/apple-icon");

  if (isPublicAssetOrFeed) {
    return withSecurityHeaders(NextResponse.next());
  }

  const isLoginPage = pathname.startsWith("/login");
  const isAuthenticated = await hasValidSession(request);

  if (!isAuthenticated && !isLoginPage) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.search = "";
    return withSecurityHeaders(NextResponse.redirect(loginUrl));
  }

  if (isAuthenticated && isLoginPage) {
    const homeUrl = request.nextUrl.clone();
    homeUrl.pathname = "/";
    homeUrl.search = "";
    return withSecurityHeaders(NextResponse.redirect(homeUrl));
  }

  return withSecurityHeaders(NextResponse.next());
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};

