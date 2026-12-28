import { NextRequest } from "next/server";
import { json, membership, withAuth } from "../server";

export function GET(request: NextRequest) {
  return withAuth(request, async ({ client }) => {
    const member = await membership(client);
    return json({ authenticated: !!member, member });
  });
}
