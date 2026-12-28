import assert from "node:assert/strict";
import test from "node:test";
import { pages, catalogFor } from "../app/_components/photos.ts";

test("a public preview replaces only the selected July slot", () => {
  const row = {id:"9-2", preview_id:"ngaren/previews/juli-02", caption:"  Cipelah  ", original_id:"private"};
  const result = catalogFor([row], "demo");
  const photo = result[8][1];
  assert.equal(photo.caption, "Cipelah");
  assert.match(photo.src, /w_640,h_640/);
  assert.match(photo.preview, /w_1280,h_1280/);
  assert.equal(photo.fallback, pages[8][1].src);
  assert.equal(result.flat().length,64);
  assert.equal(result[8][0], pages[8][0]);
  assert.ok(!JSON.stringify(result).includes("private"));
});

test("missing, invalid and private media never replace placeholders", () => {
  for (const preview_id of [null,"../test","ngaren/originals/test","https://example.com","ngaren/previews/x?y"]) {
    assert.deepEqual(catalogFor([{id:"1-1",preview_id}], "demo"), pages);
  }
  assert.deepEqual(catalogFor(null, "demo"), pages);
});
