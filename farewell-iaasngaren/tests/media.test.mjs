import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, copyFile, writeFile, rm, readdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";
import { init, scan, sync } from "../scripts/media-plan.mjs";

async function setup(t) {
  const root = await mkdtemp(join(tmpdir(), "ngaren-test-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  await init(root);
  return root;
}

test("partial month, preview size, private upload, caption and replacement", async t => {
  const root = await setup(t);
  assert.equal((await readdir(root)).length, 7);
  assert.deepEqual(await scan(root), []);
  await copyFile("public/journal/desk.webp", join(root, "juli/05.webp"));
  await writeFile(join(root,"juli/captions.json"), '{"05":"Cipelah"}');
  const plans = await scan(root,"juli");
  assert.equal(plans[0].id,"10-1");
  const log = [];
  const row = {id:"10-1", preview_id:null, caption:null};
  const api = {
    list: async () => [row],
    upload: async (id, bytes, type) => {
      log.push(type);
      const meta = await sharp(bytes).metadata();
      assert.equal(meta.width, type === "authenticated" ? 1672 : 1280);
    },
    publish: async body => {
      row.caption = body.new_caption;
      row.preview_id = body.new_preview;
    },
  };
  await sync(plans, api);
  assert.equal(row.caption,"Cipelah");
  assert.deepEqual(log,["authenticated","upload"]);
  assert.deepEqual(await sync(plans,api),["skip"]);
  assert.deepEqual(await sync([{...plans[0],caption:"Baru"}],api),["caption"]);
  assert.equal(row.caption,"Baru");
  row.preview_id="ngaren/previews/manual";
  assert.deepEqual(await sync(plans,api),["protected"]);
  assert.equal(log.length,2);
  assert.deepEqual(await sync(plans,api,"10-1"),["upload"]);
});

test("invalid batches fail before publishing", async t => {
  const root = await setup(t);
  await assert.rejects(scan(root,"januari"));
  for (const file of ["08.jpg","01.webp","captions.json","01.gif","00.jpg"]) {
    const path = join(root,"maret",file);
    await writeFile(path,"invalid");
    await assert.rejects(scan(root));
    await rm(path);
  }
  for (const file of ["01.webp","01.jpg"])
    await copyFile("public/journal/photos/0.webp",join(root,"maret",file));
  await assert.rejects(scan(root));
});

test("failed preview cannot publish and retry uses the same IDs", async t => {
  const root = await setup(t);
  await copyFile("public/journal/photos/1.webp",join(root,"maret/03.webp"));
  const plans = await scan(root);
  assert.equal(plans[0].id,"2-1");
  let published = 0;
  const calls = [];
  const api = {
    list: async () => [{id:"2-1",preview_id:null,caption:null}],
    upload: async id => { calls.push(id); if (calls.length === 2) throw Error("offline"); },
    publish: async () => { published++; },
  };
  await assert.rejects(sync(plans,api),/offline/);
  assert.equal(published,0);
  await sync(plans,api);
  assert.deepEqual(calls.slice(0,2),calls.slice(2));
  assert.equal(published,1);
});
test("all 64 local names map to their page and position", async t => {
  const root = await setup(t);
  const months = ["maret","april","mei","juni","juli","agustus","september"];
  const counts = [7,9,10,10,8,10,10];
  for (const [i, month] of months.entries()) {
    for(let j=1;j<=counts[i];j++)
      await copyFile("public/journal/photos/11.webp",join(root,month,String(j).padStart(2,"0")+".webp"));
  }
  const plans = await scan(root);
  const expected = [2,5,3,6,6,4,4,6,4,4,5,5,4,6].flatMap((n,i) =>
    Array.from({length:n},(_,j)=>(i+1)+"-"+(j+1)));
  assert.deepEqual(plans.map(p=>p.id),expected);
  assert.equal(new Set(plans.map(p=>p.preview)).size,64);
});
