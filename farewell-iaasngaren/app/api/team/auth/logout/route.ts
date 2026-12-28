import { NextRequest } from "next/server";
import { json, withAuth } from "../server";

export function POST(request: NextRequest) {
  return withAuth(request, async ({ client }) => {
    const { error } = await client.auth.signOut({ scope: "local" });
    return error ? json({ error: "logout_failed" }, 503) : json({ authenticated: false });
  });
}
