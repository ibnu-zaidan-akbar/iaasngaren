import { NextRequest } from "next/server";
import { json, membership, withTeam } from "../server";

export function GET(request: NextRequest) {
  return withTeam(request, async () => {
    const member = await membership(request);
    return json({ authenticated: !!member, member });
  });
}
