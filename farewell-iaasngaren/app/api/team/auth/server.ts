import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";

export const cookieName = "ngaren-team";
export const cookieOptions = {
  path: "/api/team", httpOnly: true, sameSite: "lax" as const,
  secure: process.env.GUESTBOOK_ORIGIN?.startsWith("https://") ?? false,
};
export function json(body: object, status = 200) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
}

export async function withTeam(request: NextRequest, run: () => Promise<NextResponse>) {
  const origin = process.env.GUESTBOOK_ORIGIN;
  const code = process.env.TEAM_ACCESS_CODE ?? "";
  if (!origin || code.trim() !== code || [...code].length < 16 || [...code].length > 64 ||
      !process.env.SUPABASE_SECRET_KEY?.startsWith("sb_secret_") || !process.env.SUPABASE_URL)
    return json({ error: "team_not_configured" }, 503);
  if (request.method === "POST" && request.headers.get("origin") !== origin)
    return json({ error: "invalid_origin" }, 403);
  try {
    return await run();
  } catch {
    return json({ error: "team_unavailable" }, 503);
  }
}

export async function database(path: string, body?: object) {
  const url = new URL("/rest/v1/" + path, process.env.SUPABASE_URL);
  if (url.protocol !== "https:" && url.hostname !== "127.0.0.1") throw Error("Invalid URL");
  const response = await fetch(url, {
    method: body ? "POST" : "GET", redirect: "error", cache: "no-store",
    signal: AbortSignal.timeout(6000),
    headers: { apikey: process.env.SUPABASE_SECRET_KEY!, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw Error("Team database unavailable");
  return response.json();
}

export function matches(code: string) {
  const digest = (text: string) => createHash("sha256").update(text).digest();
  return timingSafeEqual(digest(code), digest(process.env.TEAM_ACCESS_CODE!));
}

// Rotating the shared code also invalidates previously issued cookies.
export function tokenHash(token: string) {
  return createHmac("sha256", process.env.TEAM_ACCESS_CODE!).update(token).digest("hex");
}

export function currentHash(request: NextRequest) {
  const token = request.cookies.get(cookieName)?.value;
  return token && /^[a-f0-9]{64}$/.test(token) ? tokenHash(token) : null;
}

export async function membership(request: NextRequest) {
  const hash = currentHash(request);
  if (!hash) return null;
  return database("rpc/team_session", { action: "read", token_hash: hash });
}
