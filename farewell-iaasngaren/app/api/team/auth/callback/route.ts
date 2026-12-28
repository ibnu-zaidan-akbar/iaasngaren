import { NextRequest, NextResponse } from "next/server";
import { membership, withAuth } from "../server";

export function GET(request: NextRequest) {
  return withAuth(request, async ({ client, origin }) => {
    const back = new URL("/team", origin);
    const code = request.nextUrl.searchParams.get("code");
    if (code) {
      const { error } = await client.auth.exchangeCodeForSession(code);
      if (!error) {
        if (await membership(client)) return NextResponse.redirect(back, 303);
        await client.auth.signOut({ scope: "local" });
      }
    }
    back.searchParams.set("auth", "failed");
    return NextResponse.redirect(back, 303);
  });
}
