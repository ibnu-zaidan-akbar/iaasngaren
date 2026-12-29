"use client";

import { useEffect, useRef, useState } from "react";
import { months } from "../_components/book";
import type { Photo } from "../_components/photos";
import { LargePrint, Modal } from "./TeamSections";
import s from "./dome.module.css";

const step = 15;
const wrap = (n: number, size: number) => ((n % size) + size) % size;
const clamp = (n: number, limit: number) => Math.max(-limit, Math.min(limit, n));

export function DomeGallery({ photos }: { photos: Photo[] }) {
  const stage = useRef<HTMLDivElement>(null);
  const sphere = useRef<HTMLDivElement>(null);
  const [column, setColumn] = useState(0);
  const [near, setNear] = useState(false);
  const [selected, select] = useState<number | null>(null);
  const [paused, pause] = useState(false);
  const move = useRef<(direction: number) => void>(() => {});
  const dragged = useRef(false);
  const opened = selected !== null;

  useEffect(() => {
    const viewport = stage.current!;
    const world = sphere.current!;
    const preference = matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => pause(preference.matches);
    sync();
    preference.addEventListener("change", sync);
    const observer = new IntersectionObserver(([entry]) => setNear(entry.isIntersecting),
      { rootMargin: "180px 0px" });
    observer.observe(viewport);

    let yaw = 0, pitch = 0, speed = 0, last = 0, idleUntil = 0, frame = 0;
    let center = 0;
    let active = false;
    let target: number | null = null;
    let drag: { id: number; x: number; y: number; time: number } | null = null;

    function draw() {
      world.style.transform = "translateZ(calc(-1 * var(--radius))) rotateX(" + pitch +
        "deg) rotateY(" + (-yaw) + "deg)";
      const next = Math.round(yaw / step);
      if (next !== center) { center = next; setColumn(next); }
    }
    function animate(now: number) {
      const dt = Math.min(40, now - last);
      last = now;
      if (!drag && !document.querySelector("dialog[open]")) {
        const before = yaw;
        const still = viewport.dataset.paused === "true";
        if (target !== null) {
          yaw += (target - yaw) * (preference.matches ? 1 : 1 - Math.exp(-dt / 100));
          if (Math.abs(target - yaw) < .025) { yaw = target; target = null; }
        } else if (Math.abs(speed) > .001) {
          yaw += speed * dt;
          speed *= Math.exp(-dt / 210);
        } else if (!still && now > idleUntil && !viewport.matches(":focus-visible")) {
          yaw += dt * (viewport.matches(":hover") ? .0009 : .003);
        }
        if (yaw !== before) draw();
      }
      if (active && (target !== null || Math.abs(speed) > .001 || viewport.dataset.paused !== "true"))
        frame = requestAnimationFrame(animate);
      else frame = 0;
    }
    function wake() {
      if (active && !frame) { last = performance.now(); frame = requestAnimationFrame(animate); }
    }
    const visibility = new IntersectionObserver(([entry]) => {
      active = entry.isIntersecting;
      if (active) wake();
      else { cancelAnimationFrame(frame); frame = 0; }
    });
    const playback = new MutationObserver(wake);
    playback.observe(viewport, { attributes: true, attributeFilter: ["data-paused"] });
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
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, time: e.timeStamp };
    }
    function pan(e: PointerEvent) {
      if (!drag || e.pointerId !== drag.id) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!dragged.current && Math.hypot(dx, dy) < 6) return;
      if (!dragged.current) viewport.setPointerCapture(e.pointerId);
      dragged.current = true;
      const factor = 57.3 / world.offsetWidth;
      yaw -= dx * factor;
      if (e.pointerType !== "touch") pitch = clamp(pitch + dy * factor, 19);
      speed = clamp(-dx * factor / Math.max(e.timeStamp - drag.time, 8), .11);
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, time: e.timeStamp };
      draw();
    }
    function release(e: PointerEvent) {
      if (drag?.id !== e.pointerId) return;
      if (e.type === "pointercancel" || e.timeStamp - drag.time > 80 || preference.matches) speed = 0;
      drag = null;
      idleUntil = performance.now() + 2500;
      wake();
    }
    viewport.addEventListener("pointerdown", down);
    window.addEventListener("pointermove", pan);
    window.addEventListener("pointerup", release);
    window.addEventListener("pointercancel", release);
    return () => {
      observer.disconnect();
      visibility.disconnect();
      playback.disconnect();
      cancelAnimationFrame(frame);
      preference.removeEventListener("change", sync);
      viewport.removeEventListener("pointerdown", down);
      window.removeEventListener("pointermove", pan);
      window.removeEventListener("pointerup", release);
      window.removeEventListener("pointercancel", release);
    };
  }, []);

  // Recycle only columns beyond the viewport. Indexing continues past a full turn.
  const tiles = [];
  if (near) for (let x = column - 5; x <= column + 5; x++) {
    for (let row = -2; row <= 2; row++) {
      const index = wrap(5 * x + row, photos.length);
      const photo = photos[index];
      const tilt = (row + (x % 2 ? .34 : 0)) * 11;
      const transform = "rotateY(" + x * step + "deg) rotateX(" + tilt +
        "deg) translateZ(var(--radius)) rotate(" + ((index * 7) % 5 - 2) + "deg)";
      tiles.push(<button key={x + "/" + row} className={s.tile} style={{ transform }}
        tabIndex={-1} aria-label={"Perbesar foto " + photo.caption}
        onPointerUp={e => {
          // Touch browsers can suppress the synthetic click immediately after a swipe.
          if (e.pointerType === "touch" && e.isPrimary && !dragged.current) select(index);
        }}
        onClick={e => { if (!dragged.current || !e.detail) select(index); }}>
        {/* Cloudinary already serves a sized thumbnail. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={photo.src} alt="" decoding="async" loading="lazy" draggable={false}
          onError={e => { if (photo.fallback && e.currentTarget.getAttribute("src") !== photo.fallback)
            e.currentTarget.src = photo.fallback; }} />
        <span>{months[photo.month]}</span>
      </button>);
    }
  }
  function turn(direction: number) {
    if (selected === null) move.current(direction);
    else select(wrap(selected + direction, photos.length));
  }
  return <div className={s.dome} onKeyDown={e => {
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      turn(e.key === "ArrowLeft" ? -1 : 1);
    }
  }}>
    <p>Geser untuk memutar · Ketuk foto untuk memperbesar</p>
    <div ref={stage} className={s.stage} tabIndex={0} role="group" data-paused={paused}
      aria-label="Galeri foto. Gunakan panah kiri atau kanan dan Enter untuk membuka foto."
      onKeyDown={e => {
        if (e.key === "Enter" && e.target === stage.current) select(wrap(5 * column, photos.length));
      }}>
      <div className={s.sphere} ref={sphere}>{tiles}</div>
    </div>
    <div className={s.actions}>
      <button onClick={() => turn(-1)} aria-label="Putar ke kiri">&larr;</button>
      <button onClick={() => pause(!paused)} aria-label={paused ? "Mulai rotasi" : "Jeda rotasi"}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d={paused ? "M7 4 20 12 7 20Z" : "M6 5h4v14H6zM14 5h4v14h-4z"}/>
        </svg>
      </button>
      <button onClick={() => turn(1)} aria-label="Putar ke kanan">&rarr;</button>
    </div>
    {opened && <Modal close={() => select(null)}>
      <LargePrint key={selected} photo={photos[selected]} />
      <div className={s.actions}>
        <button onClick={() => turn(-1)} aria-label="Foto sebelumnya">&larr;</button>
        <span aria-live="polite">{selected + 1} / {photos.length}</span>
        <button onClick={() => turn(1)} aria-label="Foto berikutnya">&rarr;</button>
      </div>
    </Modal>}
  </div>;
}
