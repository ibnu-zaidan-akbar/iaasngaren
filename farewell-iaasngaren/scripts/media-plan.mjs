import { mkdir, readdir, readFile, lstat } from "node:fs/promises";
import { join } from "node:path";
import { createHash } from "node:crypto";
import sharp from "sharp";
import { months } from "../app/_components/book.ts";
import { photos } from "../app/_components/photos.ts";

export const folders = months.map(m => m.toLowerCase());
const slots = folders.map((_, i) => photos.filter(p => p.month === i));

export async function init(root) {
  for (const path of [root, ...folders.map(m => join(root, m))]) {
    await mkdir(path, { recursive: true });
    if (!(await lstat(path)).isDirectory()) throw Error("Folder tidak valid: " + path);
  }
}

export async function prepare(path) {
  const info = await lstat(path);
  if (!info.isFile() || info.size > 10_000_000) throw Error(path + ": perlu file sampai 10 MB");
  const original = await readFile(path);
  const image = sharp(original, { limitInputPixels: 50000000, failOn: "warning" });
  let meta;
  let preview;
  try {
    meta = await image.metadata();
    const ext = path.split(".").pop().toLowerCase().replace(/^jpg$/, "jpeg");
    if (meta.format !== ext || (meta.pages ?? 1) !== 1) throw Error("Format tidak sesuai");
    preview = await image.rotate().resize(1280, 1280, {
      fit: "inside", withoutEnlargement: true,
    }).webp({ quality: 82 }).toBuffer();
  } catch (error) {
    throw Error(path + ": " + error.message);
  }
  const hash = createHash("sha256").update(original).digest("hex").slice(0, 32);
  return { original, preview, hash };
}

// Validate the complete batch before any network write. Retain only metadata.
export async function scan(root, month) {
  if (month !== undefined && !folders.includes(month)) throw Error("Bulan tidak dikenal");
  await init(root);
  const plans = [];
  for (const [i, name] of folders.entries()) {
    if (month && name !== month) continue;
    const dir = join(root, name);
    const files = (await readdir(dir)).sort();
    const captions = files.includes("captions.json")
      ? JSON.parse((await readFile(join(dir, "captions.json"), "utf8")).replace(/^\uFEFF/, "")) : {};
    const valid = n => /^\d{2}$/.test(n) && slots[i][Number(n) - 1];
    if (!captions || Array.isArray(captions) || typeof captions !== "object" ||
        Object.entries(captions).some(([n,c]) => !valid(n) || typeof c !== "string" || c.length > 160))
      throw Error(name + ": captions.json tidak valid");
    const seen = new Set();
    for (const file of files) {
      if (["captions.json",".DS_Store","Thumbs.db","desktop.ini"].includes(file)) continue;
      const n = /^(\d{2})\.(jpe?g|webp|png)$/i.exec(file)?.[1];
      const slot = valid(n);
      if (!slot || seen.has(n)) throw Error(name + "/" + file + ": nomor, format, atau duplikat tidak valid");
      seen.add(n);
      const path = join(dir, file);
      const { hash, preview } = await prepare(path);
      const key = name + "-" + n + "-" + hash;
      plans.push({ path, hash, id: slot.id, caption: captions[n]?.trim(), bytes: preview.length,
        preview: "ngaren/previews/" + key, original: "ngaren/originals/" + key });
    }
  }
  return plans;
}

export async function sync(plans, api, replace) {
  const rows = await api.list();
  const jobs = plans.map(plan => {
    const row = rows.find(r => r.id === plan.id);
    if (!row) throw Error("Slot tidak ditemukan: " + plan.id);
    const same = row.preview_id === plan.preview;
    const caption = plan.caption === undefined ? (same ? row.caption : null) : plan.caption || null;
    const action = same ? (caption === row.caption ? "skip" : "caption")
      : row.preview_id && replace !== plan.id ? "protected" : "upload";
    return { plan, row, caption, action };
  });
  for (const { plan, row, caption, action } of jobs) {
    console.log(plan.id, action);
    if (action === "protected" || action === "skip") continue;
    if (action === "upload") {
      const data = await prepare(plan.path);
      if (data.hash !== plan.hash) throw Error("File berubah, ulangi pengecekan");
      await api.upload(plan.original, data.original, "authenticated");
      await api.upload(plan.preview, data.preview, "upload");
    }
    await api.publish({ slot_id: plan.id, old_preview: row.preview_id, old_caption: row.caption,
      new_preview: plan.preview, new_original: plan.original, new_caption: caption });
    console.log(plan.id, "OK");
  }
  return jobs.map(job => job.action);
}
