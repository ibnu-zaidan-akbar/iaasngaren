import { NextRequest } from "next/server";
import { randomBytes } from "node:crypto";
import { cookieName, cookieOptions, currentHash, database, json, matches, tokenHash, withTeam } from "../server";

export function POST(request: NextRequest) {
  return withTeam(request, async () => {
    const body = await request.json().catch(() => null);
    if (typeof body?.profileId !== "string" ||
        !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(body.profileId) ||
        typeof body.code !== "string" || !body.code || body.code.length > 256)
      return json({ error: "invalid_input" }, 400);
    const token = randomBytes(32).toString("hex");
    const member = await database("rpc/team_session", {
      action: "login", profile: body.profileId, verified: matches(body.code),
      token_hash: tokenHash(token), previous_hash: currentHash(request),
    });
    if (member?.limited) return json({ error: "try_later" }, 429);
    if (!member) return json({ error: "invalid_login" }, 401);
    const response = json({ authenticated: true, member });
    response.cookies.set(cookieName, token, { ...cookieOptions, maxAge: 7 * 86400 });
    return response;
  });
}
