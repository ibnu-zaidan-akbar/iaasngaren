import assert from "node:assert/strict";
import test from "node:test";
import { last, step, spread } from "../app/_components/book.ts";

for (const single of [true, false]) {
  test(single ? "portrait pages" : "landscape spreads", () => {
    const pages = single ? Array.from({ length: 16 }, (_, i) => i) :
      [0, 1, 3, 5, 7, 9, 11, 13, 15];
    assert.equal(step(0, -1, single), 0);
    assert.equal(step(last, 1, single), last);
    for (let i = 1; i < pages.length; i++) {
      assert.equal(step(pages[i - 1], 1, single), pages[i]);
      assert.equal(step(pages[i], -1, single), pages[i - 1]);
    }
  });
}

test("rotating on a right page keeps the same month", () => {
  for (let i = 2; i < last; i += 2) {
    assert.equal(spread(i), i - 1);
    assert.equal(step(i, 1, false), i + 1);
  }
});
