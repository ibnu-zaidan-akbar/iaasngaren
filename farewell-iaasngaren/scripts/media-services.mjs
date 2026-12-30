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
      ? ". Cek migrasi 007 sampai 009 lalu jalankan ulang batch." : ". Cek migrasi 002 dan perubahan slot."));
    if (!body || path === "rpc/gallery_batch") return response.json();
  }

  return {
    gallery: body => request("rpc/gallery_batch", body),
    uploadClip: async (id, path) => {
      if (!/^ngaren\/gallery\/clip-[a-f0-9-]{36}$/.test(id)) throw Error("ID video tidak valid");
      const eager = [{ crop: "limit", height: 480, width: 480, quality: 72, format: "jpg" }];
      const options = { resource_type: "video", type: "upload", timeout: 300000, eager };
      try {
        const video = await cloudinary.uploader.upload(path, {
          ...options, public_id: id, asset_folder: "ngaren/gallery", overwrite: false,
          format: "mp4", transformation: [
            { crop: "limit", width: 1280, height: 1280, fps: "1-30",
              video_codec: "h264", audio_codec: "aac", quality: "auto" },
          ],
        });
        const asset = video.existing ? await cloudinary.api.resource(id, { resource_type: "video", type: "upload" }) : video;
        if (asset.public_id !== id || asset.resource_type !== "video" || asset.format !== "mp4" ||
            !(asset.width > 0 && asset.height > 0 && asset.duration > 0))
          throw Error("Hasil video tidak valid");
        // Resume a staged upload whose thumbnail was interrupted.
        const result = video.eager?.[0]?.secure_url ? video : await cloudinary.uploader.explicit(id, options);
        if (!result.eager?.[0]?.secure_url) throw Error("Thumbnail belum siap");
      } catch (error) {
        throw Error("Gagal menyiapkan MP4 atau thumbnail: " + path + " (HTTP " +
          (error?.http_code ?? "cek file dan koneksi") + "). Galeri lama tetap aktif.");
      }
    },
    destroyGallery: async id => {
      if (!/^ngaren\/gallery\/(bulk|clip)-[a-f0-9-]{36}$/.test(id)) throw Error("ID galeri tidak valid");
      const { result } = await cloudinary.uploader.destroy(id, { resource_type: id.startsWith("ngaren/gallery/clip-") ? "video" : "image", type: "upload", invalidate: true });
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
