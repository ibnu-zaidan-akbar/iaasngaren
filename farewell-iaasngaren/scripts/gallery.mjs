import { parseArgs } from "node:util";
import { resolve } from "node:path";
import { mkdir } from "node:fs/promises";
import { services } from "./media-services.mjs";
import { galleryPlan, replaceGallery } from "./gallery-plan.mjs";

async function main() {
  const { values } = parseArgs({ options: { init: { type: "boolean" }, "dry-run": { type: "boolean" } } });
  const root = resolve("gallery-media");
  if (values.init) {
    await mkdir(root, { recursive: true });
    console.log("Folder siap:", root);
    return;
  }
  const plans = await galleryPlan(root);
  console.log("Seluruh koleksi Dome Gallery akan diganti dengan", plans.length, "media unik.", plans.filter(p => p.video).length, "video.");
  if (values["dry-run"]) {
    for (const plan of plans) console.log(plan.path);
    console.log("Validasi lokal selesai. Tidak ada data dikirim.");
    return;
  }
  await replaceGallery(plans, services());
}

main().catch(error => {
  console.error("Dihentikan:", error.message);
  process.exitCode = 1;
});
