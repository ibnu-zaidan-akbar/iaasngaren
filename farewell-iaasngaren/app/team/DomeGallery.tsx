"use client";

import { useEffect, useRef, useState } from "react";
import type { GalleryPhoto } from "./galleryPhotos";
import { LargePrint, Modal } from "./TeamSections";
import s from "./dome.module.css";

const maxStep = 12;
const rows = 4;
const wrap = (n: number, size: number) => ((n % size) + size) % size;
const clamp = (n: number, limit: number) => Math.max(-limit, Math.min(limit, n));

function ClipPlayer({ photo }: { photo: GalleryPhoto }) {
  const [failed, setFailed] = useState(false);
  const [attempt, retry] = useState(0);
  return <figure className={s.clip}>
    {failed ? <button className={s.retry} onClick={() => {
      retry(n => n + 1);
      setFailed(false);
    }}>Video gagal dimuat. Coba lagi</button> :
      <video key={attempt} controls autoPlay playsInline preload="metadata" poster={photo.src}
        aria-label={photo.caption || "Video perjalanan Ngaren"} src={photo.video}
        onError={() => setFailed(true)} />}
    {photo.caption && <figcaption>{photo.caption}</figcaption>}
  </figure>;
}

export function DomeGallery({ photos }: { photos: GalleryPhoto[] }) {
  const stage = useRef<HTMLDivElement>(null);
  const sphere = useRef<HTMLDivElement>(null);
  const [span, setSpan] = useState(46);
  const [step, setStep] = useState(maxStep);
  const [column, setColumn] = useState(0);
  const [near, setNear] = useState(false);
  const [selected, select] = useState<number | null>(null);
  const move = useRef<(direction: number) => void>(() => {});
  const dragged = useRef(false);
  const opened = selected !== null;

  useEffect(() => {
    const viewport = stage.current!;
    const world = sphere.current!;
    const preference = matchMedia("(prefers-reduced-motion: reduce)");
    const observer = new IntersectionObserver(([entry]) => setNear(entry.isIntersecting),
      { rootMargin: "180px 0px" });
    observer.observe(viewport);

    let yaw = 0, pitch = 0, speed = 0, last = 0, idleUntil = 0, frame = 0;
    let center = 0, step = maxStep;
    let active = false, visible = false;
    let target: number | null = null;
    let drag: { id: number; x: number; y: number; startX: number; startY: number; time: number; tile: number | null } | null = null;

    function draw() {
      world.style.transform = "translateZ(calc(-1 * var(--radius))) rotateX(" + pitch +
        "deg) rotateY(" + (-yaw) + "deg)";
      const next = Math.round(yaw / step);
      if (next !== center) { center = next; setColumn(next); }
    }
    // Four rows plus room for the tilted edges and the top/bottom fade.
    const size = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      if (!width || !height) return;
      const radius = Math.max(width * .86, height * 1.44);
      viewport.style.setProperty("--radius", radius + "px");
      const next = Math.min(maxStep, 17.2 * height / radius);
      yaw *= next / step;
      pitch *= next / step;
      if (target !== null) target *= next / step;
      step = next;
      setSpan(Math.min(46, Math.ceil(Math.asin(Math.min(1, width / (2 * radius))) * 57.3)));
      setStep(next);
      draw();
    });
    size.observe(viewport);
    function animate(now: number) {
      const dt = Math.min(40, now - last);
      last = now;
      if (!drag) {
        const before = yaw;
        if (target !== null) {
          yaw += (target - yaw) * (preference.matches ? 1 : 1 - Math.exp(-dt / 100));
          if (Math.abs(target - yaw) < .025) { yaw = target; target = null; }
        } else if (Math.abs(speed) > .001) {
          yaw += speed * dt;
          speed *= Math.exp(-dt / 210);
        } else if (!preference.matches && now > idleUntil && !viewport.matches(":focus-visible")) {
          yaw += dt * (viewport.matches(":hover") ? .0009 : .003);
        }
        if (yaw !== before) draw();
      }
      if (active && (target !== null || Math.abs(speed) > .001 || !preference.matches))
        frame = requestAnimationFrame(animate);
      else frame = 0;
    }
    function wake() {
      if (active && !frame) { last = performance.now(); frame = requestAnimationFrame(animate); }
    }
    function syncMotion() {
      active = visible && !document.hidden && !document.querySelector("dialog[open]");
      if (active) wake();
      else { cancelAnimationFrame(frame); frame = 0; }
    }
    const visibility = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      syncMotion();
    });
    const dialogs = new MutationObserver(syncMotion);
    dialogs.observe(document.body, { subtree: true, attributeFilter: ["open"] });
    document.addEventListener("visibilitychange", syncMotion);
    preference.addEventListener("change", wake);
    visibility.observe(viewport);
    move.current = direction => {
      target = (Math.round((target ?? yaw) / step) + direction) * step;
      speed = 0;
      idleUntil = performance.now() + 3500;
      wake();
    };
    function down(e: PointerEvent) {
      if (!e.isPrimary || e.button !== 0) return;
      dragged.current = false;
      target = null;
      speed = 0;
      const raw = (e.target as Element | null)?.closest<HTMLButtonElement>("button[data-tile]")?.dataset.tile;
      const tile = raw !== undefined ? Number(raw) : null;
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, startX: e.clientX, startY: e.clientY, time: e.timeStamp, tile };
    }
    function pan(e: PointerEvent) {
      if (!drag || e.pointerId !== drag.id) return;
      const tapLimit = e.pointerType === "touch" ? 16 : 6;
      if (!dragged.current && Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) < tapLimit) return;
      if (!dragged.current) viewport.setPointerCapture(e.pointerId);
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      dragged.current = true;
      const factor = 57.3 / world.offsetWidth;
      yaw -= dx * factor;
      if (e.pointerType !== "touch") pitch = clamp(pitch + dy * factor, step);
      speed = clamp(-dx * factor / Math.max(e.timeStamp - drag.time, 8), .11);
      drag = { ...drag, x: e.clientX, y: e.clientY, time: e.timeStamp };
      draw();
    }
    function release(e: PointerEvent) {
      if (drag?.id !== e.pointerId) return;
      const tapped = !dragged.current && e.type === "pointerup" && e.pointerType === "touch" ? drag.tile : null;
      if (e.type === "pointercancel" || e.timeStamp - drag.time > 80 || preference.matches) speed = 0;
      drag = null;
      idleUntil = performance.now() + 2500;
      wake();
      if (tapped !== null) select(tapped);
    }
    viewport.addEventListener("pointerdown", down);
    window.addEventListener("pointermove", pan);
    window.addEventListener("pointerup", release);
    window.addEventListener("pointercancel", release);
    return () => {
      observer.disconnect();
      size.disconnect();
      visibility.disconnect();
      dialogs.disconnect();
      document.removeEventListener("visibilitychange", syncMotion);
      cancelAnimationFrame(frame);
      preference.removeEventListener("change", wake);
      viewport.removeEventListener("pointerdown", down);
      window.removeEventListener("pointermove", pan);
      window.removeEventListener("pointerup", release);
      window.removeEventListener("pointercancel", release);
    };
  }, []);

  // Recycle only columns beyond the viewport. Indexing continues past a full turn.
  const tiles = [];
  const reach = Math.ceil(span / step) + 2;
  if (near) for (let x = column - reach; x <= column + reach; x++) {
    // The four central rows must cover the collection without vertical dragging.
    // Put the extra edge tiles half a collection away from their neighbours.
    for (let row = -3; row <= 3; row++) {
      const edge = row < -1 || row > 2;
      const index = wrap(rows * x + row + (edge ? Math.floor(photos.length / 2) : 0), photos.length);
      const photo = photos[index];
      const tilt = (row - .5 + (x % 2 ? .14 : -.14)) * step * .735;
      const transform = "rotateY(" + x * step + "deg) rotateX(" + tilt +
        "deg) translateZ(var(--radius)) rotate(" + ((index * 7) % 5 - 2) + "deg)";
      tiles.push(<button key={x + "/" + row} className={s.tile} data-tile={index} style={{ transform }}
        tabIndex={-1} aria-label={(photo.video ? "Buka video " : "Perbesar foto ") + (photo.caption || (index + 1))}
        onClick={e => { if (!dragged.current || !e.detail) select(index); }}>
        {/* Cloudinary already serves a sized thumbnail. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={photo.src} alt="" decoding="async" loading="lazy" draggable={false}
          onError={e => { if (photo.fallback && e.currentTarget.getAttribute("src") !== photo.fallback)
            e.currentTarget.src = photo.fallback; }} />
        {photo.video && <i className={s.play} aria-hidden="true" />}
      </button>);
    }
  }
  function turn(direction: number) {
    if (selected === null) move.current(direction);
    else select(wrap(selected + direction, photos.length));
  }
  return <div className={s.dome} onKeyDown={e => {
    if (e.target instanceof HTMLVideoElement) return;
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      turn(e.key === "ArrowLeft" ? -1 : 1);
    }
  }}>
    <p>Geser untuk memutar · Ketuk untuk membuka foto atau video</p>
    <div ref={stage} className={s.stage} tabIndex={0} role="group"
      aria-label="Galeri foto dan video. Gunakan panah kiri atau kanan dan Enter untuk membuka pilihan."
      onKeyDown={e => {
        if (e.key === "Enter" && e.target === e.currentTarget) {
          e.preventDefault();
          select(wrap(rows * column, photos.length));
        }
      }}>
      <div className={s.sphere} ref={sphere} style={{ "--tile": "calc(var(--radius) * " + step * .0153 + ")" } as React.CSSProperties}>{tiles}</div>
    </div>
    {opened && <Modal close={() => select(null)}>
      {photos[selected].video ? <ClipPlayer key={selected} photo={photos[selected]} /> :
        <LargePrint expanded key={selected} photo={photos[selected]} />}
    </Modal>}
  </div>;
}
