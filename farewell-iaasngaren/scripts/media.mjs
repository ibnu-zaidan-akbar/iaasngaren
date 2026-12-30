import { services } from "./media-services.mjs";
import { resolve } from "node:path";
import { parseArgs } from "node:util";
import { folders, init, scan, sync } from "./media-plan.mjs";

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
