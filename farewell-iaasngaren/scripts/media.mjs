import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { parseArgs } from "node:util";
import { v2 as cloudinary } from "cloudinary";
import { folders, init, scan, sync } from "./media-plan.mjs";

function services() {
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
    if (!response.ok) throw Error("Supabase HTTP " + response.status + ". Cek migrasi 002 dan perubahan slot.");
    if (!body) return response.json();
  }

  return {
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

async function main() {
  const { values } = parseArgs({ options: {
    init: { type: "boolean" }, check: { type: "boolean" }, "dry-run": { type: "boolean" },
    month: { type: "string" }, replace: { type: "string" },
  } });
  if (values.check) {
    const slots = await services().list();
    if (slots.length !== 64 || new Set(slots.map(s => s.id)).size !== 64)
      throw Error("Jumlah slot tidak sesuai");
    console.log("64 slot terbaca. Tidak ada perubahan.");
    return;
  }
  const root = resolve("scrapbook-media");
  if (values.init) {
    await init(root);
    console.log(root, folders.join(", "));
    return;
  }
  const plans = await scan(root, values.month?.toLowerCase());
  if (values.replace !== undefined && !plans.some(p => p.id === values.replace))
    throw Error("ID slot pengganti tidak cocok dengan file lokal");
  for (const p of plans) console.log(p.path, "->", p.id, p.bytes, "byte WebP");
  if (values["dry-run"] || !plans.length) {
    console.log(plans.length, "foto lokal. Tidak ada data dikirim.");
    return;
  }
  const actions = await sync(plans, services(), values.replace);
  console.log("Selesai.", actions.length, "slot diperiksa. protected = slot lama dipertahankan.");
}

main().catch(error => {
  console.error("Dihentikan:", error.message);
  process.exitCode = 1;
});
