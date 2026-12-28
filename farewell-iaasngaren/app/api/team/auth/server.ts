import { createServerClient } from "@supabase/ssr";
import { NextRequest, NextResponse } from "next/server";

const path = "/api/team";
export const callback = path + "/auth/callback";

export function json(body: object, status = 200) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
}

function context(request: NextRequest) {
  const base = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  const origin = process.env.GUESTBOOK_ORIGIN ||
    (process.env.NODE_ENV === "development" ? "http://localhost:3000" : "");
  if (!base || !key?.startsWith("sb_publishable_") || !origin) return;
  const url = new URL(origin);
  if (url.origin !== origin || (url.protocol !== "https:" &&
      !["http://localhost:3000", "http://127.0.0.1:3000"].includes(origin))) return;

  const pending = new NextResponse();
  const client = createServerClient(base, key, {
    cookieOptions: { name: "ngaren-guestbook", path },
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(changes, headers) {
        for (const [name, value] of Object.entries(headers ?? {})) pending.headers.set(name, value);
        for (const { name, value, options } of changes) {
          pending.cookies.set(name, value, {
            ...options, path, secure: url.protocol === "https:", httpOnly: true, sameSite: "lax",
          });
        }
      },
    },
  });
  return { client, origin, pending };
}

type Context = NonNullable<ReturnType<typeof context>>;

export async function withAuth(request: NextRequest, run: (ctx: Context) => Promise<NextResponse>) {
  try {
    const ctx = context(request);
    if (!ctx) return json({ error: "auth_not_configured" }, 503);
    if (request.method === "POST" && request.headers.get("origin") !== ctx.origin)
      return json({ error: "invalid_origin" }, 403);
    const response = await run(ctx);
    for (const cookie of ctx.pending.cookies.getAll()) response.cookies.set(cookie);
    response.headers.set("Cache-Control", "private, no-store");
    response.headers.set("Referrer-Policy", "no-referrer");
    return response;
  } catch {
    return json({ error: "auth_unavailable" }, 503);
  }
}

export async function membership(client: Context["client"]) {
  const { data: { user }, error } = await client.auth.getUser();
  if (error && error.name !== "AuthSessionMissingError" && (!error.status || error.status >= 500))
    throw error;
  if (!user || error) return null;
  if (user.app_metadata.provider !== "google") return null;
  const result = await client.from("guestbook_members").select("id,display_name")
    .eq("id", user.id).eq("active", true).maybeSingle();
  if (result.error) throw result.error;
  return result.data;
}
