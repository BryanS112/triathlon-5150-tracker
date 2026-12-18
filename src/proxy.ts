import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE_NAME } from "@/lib/auth-secret";
import { verifySessionToken } from "@/lib/session-token";

function withSecurityHeaders(response: NextResponse): NextResponse {
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  return response;
}

function isSafeRedirectPath(pathname: string): boolean {
  return (
    pathname.startsWith("/") &&
    !pathname.startsWith("//") &&
    !pathname.startsWith("/\\")
  );
}

function isLocalDevProxyBypassEnabled(): boolean {
  return (
    process.env.NODE_ENV === "development" &&
    !process.env.VERCEL &&
    process.env.ALLOW_LOCAL_DEV_AUTH_BYPASS === "true"
  );
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Endpoint público protegido por su propio ics_token con comparación en tiempo constante
  if (pathname === "/api/calendar/ics") {
    return withSecurityHeaders(NextResponse.next());
  }

  const rawToken = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const session = rawToken ? await verifySessionToken(rawToken) : null;
  const isLoginRoute = pathname === "/login" || pathname.startsWith("/login/");

  if (isLoginRoute) {
    if (session) {
      const homeUrl = request.nextUrl.clone();
      homeUrl.pathname = "/";
      homeUrl.search = "";
      return withSecurityHeaders(NextResponse.redirect(homeUrl));
    }

    const response = withSecurityHeaders(NextResponse.next());
    if (rawToken) {
      response.cookies.delete(SESSION_COOKIE_NAME);
    }
    return response;
  }

  if (session || isLocalDevProxyBypassEnabled()) {
    return withSecurityHeaders(NextResponse.next());
  }

  // Las rutas API devuelven 401 JSON en lugar de redirigir a HTML
  if (pathname.startsWith("/api/")) {
    const response = NextResponse.json(
      { error: "No autorizado" },
      { status: 401 }
    );
    if (rawToken) {
      response.cookies.delete(SESSION_COOKIE_NAME);
    }
    return withSecurityHeaders(response);
  }

  const loginUrl = request.nextUrl.clone();
  loginUrl.pathname = "/login";
  loginUrl.search = "";
  if (pathname !== "/" && isSafeRedirectPath(pathname)) {
    loginUrl.searchParams.set("next", pathname);
  }

  const response = NextResponse.redirect(loginUrl);
  if (rawToken) {
    response.cookies.delete(SESSION_COOKIE_NAME);
  }
  return withSecurityHeaders(response);
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|sw\\.js|manifest\\.json|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
