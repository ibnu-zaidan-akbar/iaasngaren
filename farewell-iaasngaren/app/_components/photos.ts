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

export type Photo = (typeof pages)[number][number];
export const photos = pages.flat();
