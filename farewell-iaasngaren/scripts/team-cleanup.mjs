import { removeVideo } from "../app/api/team/content/video.mjs";

const url = new URL("/rest/v1/rpc/team_cleanup", process.env.SUPABASE_URL);
if (url.protocol !== "https:" || !process.env.SUPABASE_SECRET_KEY) throw Error("Check Supabase config");
async function cleanup(removed) {
  const r = await fetch(url, {
    method: "POST", redirect: "error", signal: AbortSignal.timeout(10000),
    headers: { apikey: process.env.SUPABASE_SECRET_KEY, "Content-Type": "application/json" },
    body: JSON.stringify({ removed }),
  });
  if (!r.ok) throw Error("Cleanup RPC failed");
  return r.json();
}
const tickets = await cleanup(null);
console.log("Retired or abandoned uploads:", tickets.length);
if (process.argv.includes("--apply")) {
  for (const id of tickets) {
    try {
      await removeVideo(id);
      await cleanup(id);
    } catch {
      process.exitCode = 1;
      console.error("Retry cleanup for", id);
    }
  }
}
