import { NextRequest } from "next/server";
import { currentHash, membership, database, json, withTeam } from "../auth/server";
import { inspect, playback, removeVideo, signUpload } from "./video.mjs";

const statuses: Record<string, number> = {
  unauthorized: 401, invalid_ticket: 409, not_found: 404, try_later: 429,
};
function failure(error: string) {
  return json({ error }, statuses[error] ?? 503);
}
export function GET(request: NextRequest) {
  return withTeam(request, async () => {
    const mine = request.nextUrl.searchParams.get("scope") === "mine";
    const result = await database("rpc/team_content", {
      op: mine ? "mine" : "list", session_digest: mine ? currentHash(request) : null,
    });
    if (result.error) return failure(result.error);
    const items: { profileId: string; displayName: string; videoId?: string }[] = result.items;
    const params = request.nextUrl.searchParams;
    if (!mine && params.get("view") === "senders") {
      const senders = new Map(items.map(({ profileId, displayName }) =>
        [profileId, { profileId, displayName }]));
      return json({ items: [...senders.values()] });
    }
    const id = mine ? null : params.get("profile");
    const letters = id === null ? items : items.filter(item => item.profileId === id);
    return json({ items: await Promise.all(letters.map(async ({ videoId, ...rest }: { videoId?: string }) =>
      videoId ? { ...rest, url: await playback(videoId) } : rest)) });
  });
}

export function POST(request: NextRequest) {
  return withTeam(request, async () => {
    const session_digest = currentHash(request);
    if (!session_digest) return failure("unauthorized");
    // Compare against the cookie on this same request, even when another tab just switched profiles.
    const expected = request.headers.get("X-Team-Profile");
    if (expected !== null && (await membership(request))?.id !== expected) return failure("unauthorized");
    const call = (op: string, fields: object = {}) =>
      database("rpc/team_content", { op, session_digest, ...fields });
    const invalid = () => json({ error: "invalid_input" }, 400);
    const data = await request.json().catch(() => null);
    if (!data || typeof data !== "object" || Array.isArray(data)) return invalid();
    const { action, kind, message, published, ticket, bytes } = data;
    if (published !== undefined && typeof published !== "boolean") return invalid();
    const keys = (...allowed: string[]) =>
      Object.keys(data).every(k => k === "action" || allowed.includes(k));

    let result;
    switch (action) {
      case "save": {
        if (!keys("message", "published") || typeof message !== "string" ||
            !message.trim() || message.includes("\u0000") || [...message.trim()].length > 3000)
          return invalid();
        result = await call("save", { body: message.trim(), visible: published ?? true });
        break;
      }
      case "reserve": {
        if (!keys("bytes") || !Number.isInteger(bytes) || bytes < 1 || bytes > 60000000) return invalid();
        const upload = await call("reserve");
        return upload.error ? failure(upload.error) : json(signUpload(upload.ticket));
      }
      case "finish": {
        if (!keys("ticket", "published") || typeof ticket !== "string" ||
            !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(ticket)) return invalid();
        const check = await call("verify", { ticket });
        if (check.error) return failure(check.error);
        const asset = await inspect(ticket);
        if (!asset) return json({ error: "invalid_video" }, 422);
        result = await call("finish", { ticket, visible: published ?? true, ...asset });
        break;
      }
      case "publish":
      case "delete": {
        if (kind !== "text" && kind !== "video") return invalid();
        if (action === "publish" ? !keys("kind", "published") || published === undefined : !keys("kind"))
          return invalid();
        result = await call(action, { item: kind, visible: published });
        break;
      }
      default: return invalid();
    }
    if (result.error) return failure(result.error);
    // Detach first. A failed Cloudinary request must not roll back the new content.
    if (result.retired) {
      try {
        await removeVideo(result.retired);
        await database("rpc/team_cleanup", { removed: result.retired });
      } catch {
        return json({ ok: true, cleanupPending: true });
      }
    }
    return json({ ok: true });
  });
}
