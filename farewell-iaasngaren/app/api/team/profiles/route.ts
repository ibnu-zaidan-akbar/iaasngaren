import { NextRequest } from "next/server";
import { database, json, withTeam } from "../auth/server";

export function GET(request: NextRequest) {
  return withTeam(request, async () => {
    const profiles = await database("team_profiles?select=id,display_name&active=eq.true&order=display_name");
    return json({ profiles });
  });
}
