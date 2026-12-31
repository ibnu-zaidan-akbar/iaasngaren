import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { photos } from "../app/_components/photos.ts";
import { galleryPhotos } from "../app/team/galleryPhotos.ts";
import { readTeamMedia } from "../app/team/teamMedia.ts";

test("Team media uses the server RPC and validates Cloudinary IDs", async t => {
  const id = "00000000-0000-4000-8000-000000000001";
  const other = "00000000-0000-4000-8000-000000000002";
  const server = http.createServer((req, res) => {
    if (req.url !== "/rest/v1/rpc/team_media" || req.headers.apikey !== "sb_secret_fixture")
      return res.writeHead(403).end();
    res.end(JSON.stringify({
      portraits: { [id]: "ngaren/portraits/ani-v1", [other]: "https://example.org" },
      gallery: [
        { publicId: "ngaren/gallery/sun", month: 9, caption: " Senja " },
        { publicId: "picture_45", caption: null },
        { publicId: "../invalid", month: 4 },
      ],
    }));
  });
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  t.after(() => server.close());
  const original = { ...process.env };
  t.after(() => {
    for (const key of ["SUPABASE_URL", "SUPABASE_SECRET_KEY"]) {
      if (original[key] === undefined) delete process.env[key];
      else process.env[key] = original[key];
    }
  });
  process.env.SUPABASE_URL = "http://127.0.0.1:" + server.address().port;
  process.env.SUPABASE_SECRET_KEY = "sb_secret_fixture";
  const { gallery, portraits } = await readTeamMedia("demo");
  assert.deepEqual(Object.keys(portraits), [id]);
  assert.ok(portraits[id].endsWith("/ngaren/portraits/ani-v1"));
  const result = galleryPhotos(photos, "demo", gallery);
  assert.deepEqual(result.map(p => p.caption), ["Senja", ""]);
  assert.ok(result[0].src.includes("w_640"));
  assert.ok(result[0].preview.includes("w_1280"));
  assert.ok(result[1].src.endsWith("/picture_45"));
  assert.deepEqual(await readTeamMedia("bad/cloud"), { portraits: {}, gallery: [] });
  assert.equal(galleryPhotos(photos, "demo", []).length, 12);
});

test("dome renders a JPEG poster and keeps the MP4 URL separate", () => {
  const id = "ngaren/gallery/clip-00000000-0000-4000-8000-000000000001";
  const [clip, photo] = galleryPhotos(photos,"demo",[{publicId:id},{publicId:"ngaren/gallery/test"}]);
  assert.equal(clip.src,"https://res.cloudinary.com/demo/video/upload/c_limit,f_jpg,h_480,q_72,so_auto,w_480/"+id+".jpg");
  assert.equal(clip.video,"https://res.cloudinary.com/demo/video/upload/"+id+".mp4");
  assert.equal(photo.video,undefined);
});
