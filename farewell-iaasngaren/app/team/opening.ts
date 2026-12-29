import type { Photo } from "../_components/photos";

export function chooseOpening(photos: Photo[], random = Math.random) {
  // The same upload in different scrapbook slots shares the final hash.
  const seen = new Set<string>();
  const result: Photo[] = [];
  for (const uploaded of [true, false]) {
    const pool = photos.filter(photo => {
      if (Boolean(photo.preview) !== uploaded) return false;
      const key = photo.src.match(/-([a-f0-9]{32})$/)?.[1] ?? photo.src;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    while (pool.length && result.length < 3) {
      result.push(pool.splice(Math.floor(random() * pool.length), 1)[0]);
    }
    if (result.length === 3) break;
  }
  return result;
}
