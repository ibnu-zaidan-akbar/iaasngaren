import { useEffect, useRef, useState } from "react";
import { months } from "./book";
import { usePhotoSource } from "./usePhotoSource";
import type { Photo } from "./photos";
import d from "./Decorations.module.css";

export function PhotoViewer({ photos, initial, onClose }: { photos: Photo[]; initial: Photo; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const finger = useRef<number | null>(null);
  const group = photos.filter(photo => photo.month === initial.month);
  const [index, setIndex] = useState(() => group.indexOf(initial));
  const photo = group[index];
  const src = usePhotoSource(photo, true);

  function advance(delta: number) {
    setIndex(i => (i + delta + group.length) % group.length);
  }

  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  return <dialog ref={dialog} className={d.viewer} aria-label="Galeri foto" onClose={onClose}
    onClick={e => { if (e.target === dialog.current) dialog.current.close(); }}
    onKeyDown={e => {
      e.stopPropagation();
      if (e.key === "ArrowRight") advance(1);
      if (e.key === "ArrowLeft") advance(-1);
    }}>
    <figure onPointerDown={e => {
      if (!e.isPrimary) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      finger.current = e.clientX;
    }} onPointerCancel={() => { finger.current = null; }}
      onPointerUp={e => {
        if (!e.isPrimary || finger.current === null) return;
        const diff = finger.current - e.clientX;
        if (Math.abs(diff) > 35) advance(Math.sign(diff));
        finger.current = null;
      }}>
      <div role="img" aria-label={photo.caption} style={{ backgroundImage: "url(" + src + ")" }} />
      <figcaption aria-live="polite">{photo.caption}<small>{months[photo.month]} · {index + 1} / {group.length}</small></figcaption>
    </figure>
    <button aria-label="Tutup galeri" onClick={() => dialog.current?.close()}>×</button>
    <button aria-label="Foto sebelumnya" onClick={() => advance(-1)}>‹</button>
    <button aria-label="Foto berikutnya" onClick={() => advance(1)}>›</button>
  </dialog>;
}
