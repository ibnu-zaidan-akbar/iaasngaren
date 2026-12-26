import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import test from "node:test";
import { pages, photos } from "../app/_components/photos.ts";
import { months } from "../app/_components/book.ts";

test("each spread has the intended number of photo slots on both sides", () => {
  assert.equal(pages.length, months.length * 2);
  assert.deepEqual(pages.map(p => p.length), [2, 5, 3, 6, 6, 4, 4, 6, 4, 4, 5, 5, 4, 6]);
  assert.equal(new Set(photos.map(p => p.id)).size, 64);
});

test("gallery items stay in their month and have local artwork", () => {
  pages.forEach((page, i) => {
    for (const photo of page) {
      assert.equal(photo.month, Math.floor(i / 2));
      assert.ok(photo.caption.trim());
      assert.ok(existsSync(new URL("../public" + photo.src, import.meta.url)), photo.src);
    }
  });
});
