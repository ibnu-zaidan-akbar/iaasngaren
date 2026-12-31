import test from "node:test";
import assert from "node:assert/strict";
import { v2 as cloudinary } from "cloudinary";
import { inspect, playback, removeVideo, signUpload } from "../app/api/team/content/video.mjs";

test("Video metadata is taken from the authenticated Cloudinary asset", async t => {
  process.env.CLOUDINARY_API_KEY="test";
  process.env.CLOUDINARY_API_SECRET="fake";
  process.env.CLOUDINARY_CLOUD_NAME="test";
  const ticket="12345678-1234-1234-1234-123456789abc";
  const signed = signUpload(ticket);
  assert.equal(signed.fields.eager_async, "true");
  assert.ok(signed.fields.eager);
  const asset={public_id:signed.fields.public_id, type:"authenticated",
    resource_type:"video", has_video:true, codec:"h264", width:720, height:1280,
    format:"mp4", bytes:60000000, duration:600};
  let current=asset;
  t.mock.method(cloudinary.api,"resource",async (id,options)=>{
    assert.equal(id,asset.public_id);
    assert.equal(options.type,"authenticated");
    assert.equal(options.media_metadata,true);
    return current;
  });
  assert.deepEqual(await inspect(ticket),{size_bytes:asset.bytes,seconds:600});
  for(const bad of [{duration:600.1},{duration:0},{has_video:false},{has_video:undefined},{duration:undefined},{bytes:60000001},
    {format:"mov"},{public_id:"elsewhere"},{type:"upload"}]){
    current={...asset,...bad};
    assert.equal(await inspect(ticket),null);
  }
  t.mock.method(cloudinary.uploader,"destroy",async (id,options)=>{
    assert.equal(id,asset.public_id);
    assert.equal(options.resource_type,"video");
    assert.equal(options.type,"authenticated");
    return {result:"ok"};
  });
  await removeVideo(ticket);
  await assert.rejects(removeVideo("../scrapbook"));
  current = { ...asset, derived: [] };
  assert.ok(new URL(await playback(ticket)).searchParams.has("expires_at"));
  current = { ...asset, derived: [{ transformation: signed.fields.eager, format: "mp4" }] };
  const derivedUrl = await playback(ticket);
  assert.ok(derivedUrl.includes(signed.fields.eager));
  assert.ok(derivedUrl.includes("/s--"));
});
