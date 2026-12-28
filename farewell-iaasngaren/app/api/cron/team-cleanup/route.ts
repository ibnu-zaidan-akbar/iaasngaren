import { timingSafeEqual } from "node:crypto";
import { database, json } from "../../team/auth/server";
import { removeVideo } from "../../team/content/video.mjs";

export const maxDuration = 60;
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || secret.trim().length < 16 || secret === process.env.TEAM_ACCESS_CODE)
    return json({ error: "cron_not_configured" }, 503);
  const auth = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from("Bearer " + secret);
  if (auth.length !== expected.length || !timingSafeEqual(auth, expected))
    return json({ error: "unauthorized" }, 401);

  // Never accept deletion targets from the caller. Only SQL can retire a ticket.
  const deadline = Date.now() + 35000;
  let removed = 0, failed = 0;
  try {
    const tickets: string[] = await database("rpc/team_cleanup", { removed: null });
    for (const ticket of tickets) {
      if (Date.now() >= deadline) break;
      try {
        await removeVideo(ticket);
        await database("rpc/team_cleanup", { removed: ticket });
        removed++;
      } catch {
        // Unacknowledged tickets are retried on the next run.
        failed++;
      }
    }
    return json({ removed, failed, remaining: tickets.length - removed }, failed ? 502 : 200);
  } catch {
    return json({ error: "cleanup_unavailable" }, 503);
  }
}
