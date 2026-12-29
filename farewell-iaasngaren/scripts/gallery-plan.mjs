import { readFile, readdir, lstat } from "node:fs/promises";
import { join } from "node:path";
import { folders, prepare } from "./media-plan.mjs";

const ignored = new Set(["Thumbs.db", "desktop.ini", ".DS_Store"]);
const order = new Intl.Collator("id", { numeric: true });

export async function galleryPlan(root) {
  if (!(await lstat(root)).isDirectory()) throw Error("Folder gallery-media tidak valid");
  for (const item of await readdir(root)) {
    if (!ignored.has(item) && !folders.includes(item))
      throw Error("Pindahkan " + item + " ke folder bulan yang sesuai.");
  }
  const plans = new Map();
  for (const [i, name] of folders.entries()) {
    const dir = join(root, name);
    if (!(await lstat(dir)).isDirectory()) throw Error("Folder bulan tidak valid: " + dir);
    const files = (await readdir(dir)).sort(order.compare);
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
      if (!/\.(jpe?g|png|webp)$/i.test(file)) throw Error("Format tidak didukung: " + path);
      const { hash } = await prepare(path);
      if (plans.has(hash)) {
        console.log("Duplikat dilewati:", path);
        continue;
      }
      plans.set(hash, { hash, path, month: i + 3, caption: captions[file]?.trim() || null });
    }
  }
  if (!plans.size) throw Error("Folder kosong. Galeri lama tetap dipertahankan.");
  return [...plans.values()];
}

export async function replaceGallery(plans, api) {
  if (!plans.length) throw Error("Tidak ada foto.");
  const files = await api.gallery({ op: "prepare", batch: plans.map(p => p.hash) });
  const batch = [];
  for (const { path, hash, month, caption } of plans) {
    const { id, active } = files[hash];
    if (!active) {
      const data = await prepare(path);
      if (data.hash !== hash) throw Error("Foto berubah saat diproses: " + path);
      await api.upload(id, data.preview, "upload");
    }
    batch.push({ id, month, caption });
    console.log(batch.length + "/" + plans.length, active ? "Dipakai ulang" : "Diunggah", path);
  }
  const retired = await api.gallery({ op: "publish", batch });
  console.log("Galeri diganti:", batch.length, "foto.");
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
