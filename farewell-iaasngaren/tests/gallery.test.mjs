import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, copyFile, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { init } from "../scripts/media-plan.mjs";
import { galleryPlan, replaceGallery } from "../scripts/gallery-plan.mjs";
import { chooseOpening } from "../app/team/opening.ts";
import { photos } from "../app/_components/photos.ts";

test("opening prefers distinct uploads and fills missing positions from local pictures", () => {
  const uploaded = [1,2,3,4].map(i => ({ ...photos[i], preview: "large", src: "photo" + i }));
  const duplicate = { ...uploaded[0], id: "other" };
  const pool = [...photos, uploaded[0], duplicate, ...uploaded];
  assert.deepEqual(chooseOpening(pool, () => 0), uploaded.slice(0,3));
  assert.deepEqual(chooseOpening(pool, () => .99), uploaded.slice(1).reverse());
  const few = chooseOpening([uploaded[0],duplicate,...photos], () => 0);
  assert.equal(few[0], uploaded[0]);
  assert.equal(new Set(few.map(p => p.src)).size,3);
});

test("empty and invalid input stop before writes, identical files collapse, uploads precede swap", async t => {
  const root = await mkdtemp(join(tmpdir(), "ngaren-gallery-"));
  t.after(() => rm(root, { recursive: true, force: true }));

  await assert.rejects(galleryPlan(root), /kosong/);
  await copyFile("public/journal/photos/0.webp", join(root,"2.webp"));

  await copyFile("public/journal/photos/1.webp", join(root,"10.webp"));
  await writeFile(join(root,"captions.json"), '{"2.webp":"Jalan"}');
  const plans = await galleryPlan(root);
  assert.deepEqual(plans.map(p => p.caption), ["Jalan",null]);
  await init(root);
  await copyFile("public/journal/photos/0.webp", join(root,"juli/sama.webp"));
  await copyFile("public/journal/photos/2.webp", join(root,"juli/baru.webp"));
  assert.equal((await galleryPlan(root)).length,3);
  const log = [];
  const api = {
    gallery: async ({op,batch}) => {
      log.push(op);
      if (op==="prepare") return Object.fromEntries(batch.map((h,i)=>[h,{id:h,active:i===0}]));
      if (op==="publish") { assert.ok(batch.every(row => !("month" in row))); return ["old"]; }
    },
    upload: async () => { throw Error("offline"); },
    destroyGallery: async id => log.push("remove "+id),
  };
  await assert.rejects(replaceGallery(plans, api),/offline/);
  assert.deepEqual(log,["prepare"]);
  log.length=0;
  api.upload=async id => log.push(id);
  await replaceGallery(plans,api);
  assert.deepEqual(log,["prepare",plans[1].hash,"publish","remove old","cleaned"]);
  await writeFile(join(root,"3.bmp"),"invalid");
  await assert.rejects(galleryPlan(root),/Format/);
});

test("mixed gallery deduplicates video and publishes only after conversion", async t => {
  const root = await mkdtemp(join(tmpdir(), "ngaren-clips-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  await copyFile("public/team/kenangan.mp4", join(root,"1.mp4"));
  await copyFile("public/team/kenangan.mp4", join(root,"3.MP4"));
  await copyFile("public/journal/photos/0.webp", join(root,"2.webp"));
  const plans = await galleryPlan(root);
  assert.deepEqual(plans.map(p => p.video), [true,false]);
  const log = [];
  const api = {
    gallery: async ({op,batch}) => {
      log.push(op);
      if (op==="publish") {
        assert.deepEqual(batch.map(item => item.id),["clip","photo"]);
        return [];
      }
      return { [batch[0]]: {id: op==="prepare_video" ? "clip":"photo", active:false} };
    },
    uploadClip: async () => { throw Error("conversion failed"); },
    upload: async () => log.push("photo"),
  };
  await assert.rejects(replaceGallery(plans,api), /conversion failed/);
  assert.deepEqual(log,["prepare_video","prepare"]);
  log.length=0;
  api.uploadClip=async id => log.push(id);
  await replaceGallery(plans,api);
  assert.deepEqual(log,["prepare_video","prepare","clip","photo","publish"]);
});
