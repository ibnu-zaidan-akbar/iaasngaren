import { NextRequest } from "next/server";
import { cookieName, cookieOptions, currentHash, database, json, withTeam } from "../server";

export function POST(request: NextRequest) {
  return withTeam(request, async () => {
    const hash = currentHash(request);
    if (hash) await database("rpc/team_session", { action: "logout", token_hash: hash });
    const response = json({ authenticated: false });
    response.cookies.set(cookieName, "", { ...cookieOptions, maxAge: 0 });
    return response;
  });
}
