import assert from "node:assert/strict";
import test from "node:test";
import { dragThreshold, last, step, spread, warmPages } from "../app/_components/book.ts";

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

test("speculative loading stays within one upcoming spread", () => {
  for (const single of [true, false]) {
    assert.deepEqual(warmPages(0, single), [1]);
    assert.deepEqual(warmPages(last, single), []);
    for (let page = 1; page < last; page++) {
      const next = step(page, 1, single);
      const result = warmPages(page, single);
      assert.deepEqual(result, single || next === last ? [next] : [next, next + 1]);
      assert.ok(result.every(i => i <= last && i > page));
    }
  }
});

test("small finger movement on a photo remains a tap", () => {
  assert.equal(dragThreshold(true), 15);
  assert.equal(dragThreshold(false), 6);
});
