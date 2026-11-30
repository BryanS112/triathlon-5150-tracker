import { NextResponse, type NextRequest } from "next/server";
import { isNextRequestHttps } from "@/lib/auth-secret";
import { getAuthenticatedUser } from "@/lib/session";
import { getAppUrl, isStravaConfigured } from "@/lib/strava";

export async function GET(request: NextRequest) {
  const base = getAppUrl() || request.nextUrl.origin;

  if (!isStravaConfigured()) {
    return NextResponse.redirect(`${base}/integrations?strava=not_configured`);
  }

  const user = await getAuthenticatedUser();
  if (!user) return NextResponse.redirect(`${base}/integrations?strava=db_error`);

  const state = crypto.randomUUID();
  const authorize = new URL("https://www.strava.com/oauth/authorize");
  authorize.searchParams.set("client_id", process.env.STRAVA_CLIENT_ID as string);
  authorize.searchParams.set("redirect_uri", `${base}/api/strava/callback`);
  authorize.searchParams.set("response_type", "code");
  authorize.searchParams.set("approval_prompt", "auto");
  authorize.searchParams.set("scope", "activity:read_all");
  authorize.searchParams.set("state", state);

  const response = NextResponse.redirect(authorize.toString());
  response.cookies.set("strava_oauth_state", state, {
    httpOnly: true,
    secure: isNextRequestHttps(request),
    sameSite: "lax",
    path: "/",
    maxAge: 600,
  });
  return response;
}

