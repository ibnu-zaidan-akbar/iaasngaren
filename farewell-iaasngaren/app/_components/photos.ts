const captions = [
  "Jalan menuju desa", "Sawah di kaki gunung", "Atap rumah di perbukitan",
  "Air terjun", "Sepeda di pematang", "Senja di pegunungan", "Kembang sepatu",
  "Awan siang", "Cahaya di antara pepohonan", "Sungai berbatu", "Kemah di bukit", "Kabut pagi",
];

// Each pair of lists describes the left and right pages of one month.
const scenes = [
  [0, 1], [2, 8, 3, 9, 11],
  [9, 4, 11], [1, 8, 5, 6, 2, 0],
  [1, 2, 9, 0, 5, 7], [8, 6, 11, 4],
  [1, 0, 6, 7], [2, 9, 11, 5, 8, 4],
  [2, 1, 0, 8], [3, 10, 7, 9],
  [8, 4, 11, 1, 0], [7, 2, 6, 5, 9],
  [5, 7, 6, 9], [1, 0, 2, 8, 4, 11],
];

export const pages = scenes.map((row, i) => row.map((scene, position) => ({
  id: (i + 1) + "-" + (position + 1),
  src: "/journal/photos/" + scene + ".webp",
  caption: captions[scene],
  month: Math.floor(i / 2),
})));

export type Photo = (typeof pages)[number][number] & { preview?: string; fallback?: string };
export const photos = pages.flat();


export function catalogFor(rows: unknown, cloud: string): Photo[][] {
  if (!Array.isArray(rows) || !/^[a-zA-Z0-9_-]+$/.test(cloud)) return pages;
  const slots = new Map(rows.filter(row => row && typeof row.id === "string").map(row => [row.id, row]));
  return pages.map(group => group.map(photo => {
    const row = slots.get(photo.id);
    const id = row?.preview_id;
    if (typeof id !== "string" || !/^ngaren[/]previews[/][a-zA-Z0-9_-]{1,120}$/.test(id)) return photo;
    const url = (width: number) =>
      `https://res.cloudinary.com/${cloud}/image/upload/c_limit,w_${width},h_${width},f_auto,q_auto/${id}`;
    return {
      ...photo, src: url(640), preview: url(1280), fallback: photo.src,
      caption: typeof row.caption === "string" && row.caption.trim()
        ? row.caption.trim().slice(0, 160) : "Ngaren · " + photo.id,
    };
  }));
}
