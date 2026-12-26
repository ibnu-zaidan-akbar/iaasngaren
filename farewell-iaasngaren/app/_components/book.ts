export const months = ["Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September"];
export const last = months.length * 2 + 1;

// Pages 0 and 15 are covers. An open spread always starts on an odd page.
export function spread(page: number) {
  return page === 0 ? 0 : page % 2 ? page : page - 1;
}

export function step(page: number, direction: number, single: boolean) {
  if (single) return Math.max(0, Math.min(last, page + direction));
  if (page === 0) return direction > 0 ? 1 : 0;
  return Math.max(0, Math.min(last, spread(page) + direction * 2));
}

export function dragThreshold(onPhoto: boolean) {
  return onPhoto ? 15 : 6;
}

// Only warm the next visible side(s). The front cover only needs the blank album.
export function warmPages(page: number, single: boolean) {
  if (page === last) return [];
  const next = step(page, 1, single);
  return single || next === last || page === 0 ? [next] : [next, next + 1];
}
