import { catalogFor, pages } from "./photos";

export async function readCatalog() {
  const { SUPABASE_URL: base, SUPABASE_PUBLISHABLE_KEY: key, CLOUDINARY_CLOUD_NAME: cloud } = process.env;
  if (!base || !key || !cloud) return pages;
  try {
    const url = new URL("/rest/v1/scrapbook_slots?select=id,caption,preview_id&limit=64", base);
    if (url.protocol !== "https:" || !key.startsWith("sb_publishable_")) throw new Error();
    const response = await fetch(url, {
      headers: { apikey: key }, signal: AbortSignal.timeout(3000), next: { revalidate: 60 },
    });
    if (!response.ok) throw new Error();
    return catalogFor(await response.json(), cloud);
  } catch {
    console.warn("Katalog scrapbook tidak tersedia. Menggunakan foto contoh.");
    return pages;
  }
}
