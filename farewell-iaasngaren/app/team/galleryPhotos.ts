import type { Photo } from "../_components/photos";

// Optional standalone collection. Month is a calendar number (March = 3).
export type GalleryEntry = { publicId: string; month: number; caption?: string | null };

export function galleryPhotos(catalog: Photo[], cloud?: string, gallery: GalleryEntry[] = []): Photo[] {
  const collection: Photo[] = [];
  if (cloud && /^[\w-]+$/.test(cloud)) {
    for (const entry of gallery) {
      if (!entry || typeof entry.publicId !== "string") continue;
      const { publicId, caption, month } = entry;
      if (!/^(ngaren\/(gallery|previews)\/)?[\w-]{1,120}$/.test(publicId) ||
          !Number.isInteger(month) || month < 3 || month > 9) continue;
      const image = (width: number) =>
        "https://res.cloudinary.com/" + cloud + "/image/upload/c_limit,w_" + width +
        ",h_" + width + ",f_auto,q_auto/" + publicId;
      const local = catalog[collection.length % catalog.length];
      collection.push({ id: publicId, month: month - 3, caption: typeof caption === "string" ? caption.trim() : "", src: image(640),
        preview: image(1280), fallback: local.fallback ?? local.src });
    }
  }
  if (collection.length) return collection;
  // While collecting photos, fill a sparse catalog with distinct local scenes.
  const uploaded = catalog.filter(photo => photo.preview).map(photo =>
    photo.caption === "Ngaren \u00b7 " + photo.id ? { ...photo, caption: "" } : photo);
  if (uploaded.length >= 12) return uploaded;
  const scenes = new Map<string, Photo>();
  for (let i = 0; i < 7; i++) {
    const local = catalog.filter(photo => !photo.preview && photo.month === i);
    const pick = local.find(photo => !scenes.has(photo.src));
    if (pick) scenes.set(pick.src, pick);
  }
  for (const photo of catalog) {
    if (!photo.preview && !scenes.has(photo.src)) scenes.set(photo.src, photo);
  }
  return [...uploaded, ...scenes.values()].slice(0, 12);
}
