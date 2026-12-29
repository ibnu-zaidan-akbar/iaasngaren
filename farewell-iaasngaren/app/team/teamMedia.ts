import type { GalleryEntry } from "./galleryPhotos";

type Media = { portraits: Record<string, string>; gallery: GalleryEntry[] };

// Server component only. Never send database credentials to the client.
export async function readTeamMedia(cloud?: string): Promise<Media> {
  const { SUPABASE_URL: base, SUPABASE_SECRET_KEY: key } = process.env;
  const empty = { portraits: {}, gallery: [] };
  if (!cloud || !/^[\w-]+$/.test(cloud) || !base || !key?.startsWith("sb_secret_")) return empty;
  try {
    const url = new URL("/rest/v1/rpc/team_media", base);
    if (url.protocol !== "https:" && url.hostname !== "127.0.0.1") throw Error();
    const response = await fetch(url, {
      headers: { apikey: key }, redirect: "error", signal: AbortSignal.timeout(3000),
      next: { revalidate: 60 },
    });
    if (!response.ok) throw Error();
    const data = await response.json();
    const portraits: Record<string, string> = {};
    for (const [id, publicId] of Object.entries(data?.portraits ?? {})) {
      if (!/^[a-f0-9-]{36}$/.test(id) || typeof publicId !== "string" ||
          !/^(ngaren\/portraits\/)?[\w-]{1,120}$/.test(publicId)) continue;
      portraits[id] = "https://res.cloudinary.com/" + cloud +
        "/image/upload/c_fill,g_face,w_360,h_360,f_auto,q_auto/" + publicId;
    }
    return { portraits, gallery: Array.isArray(data?.gallery) ? data.gallery : [] };
  } catch {
    console.warn("Media Team tidak tersedia. Menggunakan inisial dan katalog scrapbook.");
    return empty;
  }
}
