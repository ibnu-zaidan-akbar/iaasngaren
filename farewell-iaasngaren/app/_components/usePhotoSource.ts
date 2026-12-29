import { useEffect, useState } from "react";
import type { Photo } from "./photos";

export function usePhotoSource(photo: Pick<Photo, "src" | "preview" | "fallback">, large = false) {
  const [loaded, setLoaded] = useState("");
  const src = large && photo.preview ? photo.preview : photo.src;
  const fallback = photo.fallback;
  useEffect(() => {
    if (!fallback) return;
    const image = new Image();
    image.onload = () => setLoaded(src);
    image.src = src;
    return () => { image.onload = null; };
  }, [src, fallback]);
  return !fallback || loaded === src ? src : fallback;
}
