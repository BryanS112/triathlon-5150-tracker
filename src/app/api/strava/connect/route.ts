import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getAppUrl, isStravaConfigured } from "@/lib/strava";

export async function GET(request: NextRequest) {
  const base = getAppUrl() || request.nextUrl.origin;

  if (!isStravaConfigured()) {
    return NextResponse.redirect(`${base}/integrations?strava=not_configured`);
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.redirect(`${base}/login`);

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
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 600,
  });
  return response;
}
