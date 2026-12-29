import { existsSync } from "node:fs";
import { v2 as cloudinary } from "cloudinary";

export function services() {
  if (existsSync(".env.local")) process.loadEnvFile(".env.local");
  const { SUPABASE_URL: url, SUPABASE_SECRET_KEY: key, SUPABASE_PUBLISHABLE_KEY: readKey, CLOUDINARY_CLOUD_NAME: cloud_name,
    CLOUDINARY_API_KEY: api_key, CLOUDINARY_API_SECRET: api_secret } = process.env;
  if (!/^https:\/\/[a-z0-9]+\.supabase\.co\/?$/.test(url) || !readKey || !key?.startsWith("sb_secret_") ||
      !cloud_name || !api_key || !api_secret) throw Error("Periksa kredensial lokal di MEDIA.md");
  cloudinary.config({ cloud_name, api_key, api_secret, secure: true });

  async function request(path, body) {
    const response = await fetch(new URL("/rest/v1/" + path, url), {
      method: body ? "POST" : "GET", redirect: "error", signal: AbortSignal.timeout(15000),
      headers: { apikey: body ? key : readKey, "Content-Type": "application/json" }, body: JSON.stringify(body),
    });
    if (!response.ok) throw Error("Supabase HTTP " + response.status + (path === "rpc/gallery_batch"
      ? ". Cek migrasi 007 dan 008 lalu jalankan ulang batch." : ". Cek migrasi 002 dan perubahan slot."));
    if (!body || path === "rpc/gallery_batch") return response.json();
  }

  return {
    gallery: body => request("rpc/gallery_batch", body),
    destroyGallery: async id => {
      if (!/^ngaren\/gallery\/bulk-[a-f0-9-]{36}$/.test(id)) throw Error("ID galeri tidak valid");
      const { result } = await cloudinary.uploader.destroy(id, { resource_type: "image", type: "upload", invalidate: true });
      if (result !== "ok" && result !== "not found") throw Error("Gagal membersihkan " + id);
    },
    list: () => request("scrapbook_slots?select=id,preview_id,caption&limit=64"),
    publish: body => request("rpc/publish_scrapbook_slot", body),
    upload: (id, bytes, type) => new Promise((accept, reject) => {
      const stream = cloudinary.uploader.upload_stream({
        resource_type: "image", type, public_id: id, overwrite: false,
        asset_folder: id.slice(0, id.lastIndexOf("/")), timeout: 90000,
      }, (error, result) => {
        if (error || result?.public_id !== id || result.type !== type)
          return reject(Error("Cloudinary " + id + " gagal. HTTP " + (error?.http_code ?? "cek respons")));
        accept();
      });
      stream.on("error", () => reject(Error("Upload terputus: " + id)));
      stream.end(bytes);
    }),
  };
}
