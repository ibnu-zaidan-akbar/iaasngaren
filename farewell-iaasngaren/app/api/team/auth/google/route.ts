import { NextRequest, NextResponse } from "next/server";
import { callback, json, withAuth } from "../server";

export function POST(request: NextRequest) {
  return withAuth(request, async ({ client, origin }) => {
    const { data, error } = await client.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: origin + callback, skipBrowserRedirect: true },
    });
    if (error || !data.url) return json({ error: "oauth_unavailable" }, 503);
    return NextResponse.redirect(data.url, 303);
  });
}
