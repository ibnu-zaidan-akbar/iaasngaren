import { readFile, readdir, lstat } from "node:fs/promises";
import { createReadStream } from "node:fs";
import { createHash } from "node:crypto";
import { join } from "node:path";
import { folders, prepare } from "./media-plan.mjs";

const ignored = new Set(["Thumbs.db", "desktop.ini", ".DS_Store"]);
const order = new Intl.Collator("id", { numeric: true });

async function videoHash(path) {
  const stat = await lstat(path);
  if (!stat.isFile() || !stat.size || stat.size > 100_000_000)
    throw Error("Video harus berukuran 1 byte sampai 100 MB: " + path);
  const hash = createHash("sha256").update("gallery-video-v1:");
  for await (const chunk of createReadStream(path)) hash.update(chunk);
  return hash.digest("hex").slice(0, 32);
}

export async function galleryPlan(root) {
  if (!(await lstat(root)).isDirectory()) throw Error("Folder gallery-media tidak valid");
  const plans = new Map();
  // Accept existing monthly folders without requiring them for new galleries.
  const entries = await readdir(root, { withFileTypes: true });
  const legacy = entries.filter(e => e.isDirectory() && folders.includes(e.name)).map(e => e.name);
  for (const dir of [root, ...legacy.sort(order.compare).map(name => join(root, name))]) {
    if (!(await lstat(dir)).isDirectory()) throw Error("Folder tidak valid: " + dir);
    const files = (await readdir(dir)).filter(f => dir !== root || !legacy.includes(f)).sort(order.compare);
    let captions = {};
    if (files.includes("captions.json")) {
      const path = join(dir, "captions.json");
      if (!(await lstat(path)).isFile()) throw Error("File tidak valid: " + path);
      captions = JSON.parse((await readFile(path, "utf8")).replace(/^\uFEFF/, ""));
      if (!captions || typeof captions !== "object" || Array.isArray(captions) ||
        Object.entries(captions).some(([key, value]) => !files.includes(key) ||
          typeof value !== "string" || [...value].length > 160 || value.includes("\0")))
        throw Error("Periksa nama file atau caption di " + path);
    }
    for (const file of files) {
      if (ignored.has(file) || file === "captions.json") continue;
      const path = join(dir, file);
      const video = /\.(mp4|mov|webm|m4v)$/i.test(file);
      if (!video && !/\.(jpe?g|png|webp)$/i.test(file)) throw Error("Format tidak didukung: " + path);
      const hash = video ? await videoHash(path) : (await prepare(path)).hash;
      if (plans.has(hash)) {
        console.log("Duplikat dilewati:", path);
        continue;
      }
      plans.set(hash, { hash, path, video, caption: captions[file]?.trim() || null });
    }
  }
  if (!plans.size) throw Error("Folder kosong. Galeri lama tetap dipertahankan.");
  return [...plans.values()];
}

export async function replaceGallery(plans, api) {
  if (!plans.length) throw Error("Tidak ada media.");
  const files = {};
  for (const video of [true, false]) {
    const hashes = plans.filter(p => !!p.video === video).map(p => p.hash);
    if (hashes.length) Object.assign(files, await api.gallery({
      op: video ? "prepare_video" : "prepare", batch: hashes,
    }));
  }
  const batch = [];
  for (const { path, hash, caption, video } of plans) {
    const { id, active } = files[hash];
    if (video && !active) {
      if (await videoHash(path) !== hash) throw Error("Video berubah: " + path);
      await api.uploadClip(id, path);
    } else if (!active) {
      const data = await prepare(path);
      if (data.hash !== hash) throw Error("Foto berubah saat diproses: " + path);
      await api.upload(id, data.preview, "upload");
    }
    batch.push({ id, caption });
    console.log(batch.length + "/" + plans.length, active ? "Dipakai ulang" : "Diunggah", path);
  }
  const retired = await api.gallery({ op: "publish", batch });
  console.log("Galeri diganti:", batch.length, "media.");
  const cleaned = [];
  for (const id of retired) {
    try {
      await api.destroyGallery(id);
      cleaned.push(id);
    } catch {
      console.warn("Pembersihan tertunda:", id);
    }
  }
  if (cleaned.length) await api.gallery({ op: "cleaned", batch: cleaned });
  if (cleaned.length !== retired.length)
    throw Error("Galeri sudah terbit. Jalankan ulang untuk mencoba pembersihan.");
}
