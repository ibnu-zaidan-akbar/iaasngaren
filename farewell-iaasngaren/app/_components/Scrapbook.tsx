"use client";

import { memo, useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { preload } from "react-dom";
import { dragThreshold, last, months, spread, step, warmPages } from "./book";
import { PageArt } from "./Decorations";
import { PhotoViewer } from "./PhotoViewer";
import { pages as defaults, type Photo } from "./photos";
import { animateSpread } from "./animateSpread";
import s from "./Scrapbook.module.css";

const Face = memo(function Face({ page, pages }: { page: number; pages: Photo[][] }) {
  if (page < 0 || page > last) return null;
  if (page === 0) return <div className={s.front}><span>Buka buku ↗</span></div>;
  if (page === last) return <div className={s.back} />;
  return (
    <div className={page % 2 ? s.left : s.right} data-page={page}>
      {page % 2 === 1 && <h2>{months[Math.floor(page / 2)]}</h2>}
      <PageArt page={page} items={pages[page - 1]} />
      <small>{String(page).padStart(2, "0")}</small>
    </div>
  );
});

type Turn = { to: number; fraction: number; settling: boolean; ms?: number };
const duration = 780;

function useJournalSound() {
  const [muted, setMuted] = useState(false);
  const music = useRef<HTMLAudioElement | null>(null);
  const paper = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    const effect = paper.current ??= new Audio("/journal/turn.wav");
    effect.preload = "auto";
    function syncPreference() {
      try {
        const off = localStorage.getItem("ngaren-muted") === "yes";
        setMuted(off);
        if (off) {
          if (music.current) music.current.muted = true;
          music.current?.pause();
          paper.current?.pause();
        }
      } catch { /* Storage may be disabled. */ }
    }
    const initial = requestAnimationFrame(syncPreference);
    window.addEventListener("storage", syncPreference);
    function visibility() {
      const track = music.current;
      if (document.hidden) {
        track?.pause();
        paper.current?.pause();
      } else if (track && !track.muted) {
        void track.play().catch(() => {});
      }
    }
    document.addEventListener("visibilitychange", visibility);
    return () => {
      cancelAnimationFrame(initial);
      window.removeEventListener("storage", syncPreference);
      document.removeEventListener("visibilitychange", visibility);
      music.current?.pause();
      paper.current?.pause();
    };
  }, []);

  const stop = useCallback(() => {
    music.current?.pause();
    music.current = null;
  }, []);

  function playMusic() {
    const track = music.current ??= new Audio("/journal/music.mp3");
    track.loop = true;
    track.volume = .24;
    track.muted = false;
    if (track.paused) void track.play().catch(() => {});
  }

  function updateMusic(target: number) {
    if (!target) stop();
    if (muted || typeof Audio === "undefined") return;
    if (target) playMusic();
  }

  function playPaper() {
    if (muted || typeof Audio === "undefined") return;
    const sound = paper.current ??= new Audio("/journal/turn.wav");
    sound.currentTime = 0;
    sound.volume = .46;
    void sound.play().catch(() => {});
  }

  function toggle(open: boolean) {
    if (!muted) {
      if (music.current) music.current.muted = true;
      music.current?.pause();
      paper.current?.pause();
    } else if (open) playMusic();
    setMuted(!muted);
    try { localStorage.setItem("ngaren-muted", muted ? "no" : "yes"); } catch {}
  }
  return { muted, toggle, playPaper, updateMusic, stop, cancelPaper: () => paper.current?.pause() };
}

export function Scrapbook({ pages = defaults }: { pages?: Photo[][] } = {}) {
  preload("/journal/front.webp", { as: "image", fetchPriority: "high" });
  const [page, setPage] = useState(0);
  const [single, setSingle] = useState(false);
  const [turn, setTurn] = useState<Turn | null>(null);
  const [selected, select] = useState<Photo | null>(null);
  const sound = useJournalSound();
  const { stop } = sound;
  const book = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; id: number; width: number; direction: number; photo?: string; started?: boolean } | null>(null);

  useEffect(() => {
    const query = matchMedia("(orientation: portrait)");
    function resize() {
      drag.current = null;
      setTurn(null);
      setSingle(query.matches);
    }
    resize();
    query.addEventListener("change", resize);
    return () => query.removeEventListener("change", resize);
  }, []);

  const current = single ? page : spread(page);
  const next = turn?.to ?? current;
  const forward = next > current;
  const from = Math.min(current, next);
  const to = Math.max(current, next);
  const fraction = turn?.fraction ?? 0;
  const progress = forward ? fraction : 1 - fraction;
  const coverAmount = (cover: number) =>
    (current === cover ? 1 - fraction : 0) + (next === cover ? fraction : 0);
  const closing = coverAmount(last);
  const timing = turn?.settling ? (turn.ms ?? duration) + "ms" : "0ms";

  useEffect(() => {
    // Keep speculative downloads off the cover's critical path.
    const connection = (navigator as Navigator & {
      connection?: { saveData?: boolean; effectiveType?: string };
    }).connection;
    if (connection?.saveData || connection?.effectiveType?.includes("2g") || document.hidden) return;

    const images: HTMLImageElement[] = [];
    let timer: number | undefined;
    function warm() {
      const sources = new Set<string>();
      for (const index of warmPages(current, single)) {
        if (index === last) sources.add("/journal/back.webp");
        else if (current === 0) sources.add("/journal/album.webp");
        else {
          if (index === 9) sources.add("/journal/terrain.webp");
          for (const photo of pages[index - 1]) sources.add(photo.src);
        }
      }
      for (const src of sources) {
        const image = new Image();
        image.fetchPriority = "low";
        image.decoding = "async";
        image.src = src;
        images.push(image);
        void image.decode().catch(() => {});
      }
    }
    function schedule() {
      timer = window.setTimeout(warm, 250);
    }
    if (document.readyState === "complete") schedule();
    else window.addEventListener("load", schedule, { once: true });
    return () => {
      window.removeEventListener("load", schedule);
      window.clearTimeout(timer);
      images.length = 0;
    };
  }, [current, single, pages]);

  useEffect(() => {
    if (!turn && current === 0) stop();
  }, [current, turn, stop]);

  useEffect(() => animateSpread(book.current), [page, single]);

  function navigate(direction: number) {
    if (turn || drag.current) return;
    const target = step(current, direction, single);
    if (target === current) return;
    sound.updateMusic(target);
    sound.playPaper();
    setTurn({ to: target, fraction: 0, settling: false });
  }

  // A click starts with the same resting frame as a drag.
  useEffect(() => {
    if (!turn || drag.current) return;
    if (!turn.settling) {
      let frame = requestAnimationFrame(() => {
        frame = requestAnimationFrame(() => {
          setTurn({ ...turn, fraction: 1, settling: true });
        });
      });
      return () => cancelAnimationFrame(frame);
    }
    // Wait for actual transitions, including any interrupted drag. No delay
    // is needed if reduced motion is active or the sheet is already in place.
    let active = true;
    const frame = requestAnimationFrame(() => {
      const animations = book.current?.getAnimations({ subtree: true })
        .filter(a => "transitionProperty" in a && a.transitionProperty === "transform") ?? [];
      Promise.allSettled(animations.map(a => a.finished)).then(() => {
        if (!active) return;
        if (turn.fraction === 1) setPage(turn.to);
        setTurn(null);
      });
    });
    return () => {
      active = false;
      cancelAnimationFrame(frame);
    };
  }, [turn]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (selected || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
        e.preventDefault();
        navigate(e.key === "ArrowRight" ? 1 : -1);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  function start(e: PointerEvent<HTMLDivElement>) {
    if (drag.current || turn || !e.isPrimary || e.button !== 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const direction = current === 0 ? 1 : current === last ? -1 :
      e.clientX < rect.left + rect.width / 2 ? -1 : 1;
    const button = (e.target as Element).closest<HTMLButtonElement>("button[data-photo]");
    drag.current = { photo: button?.dataset.photo, x: e.clientX, id: e.pointerId, width: rect.width, direction };
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function move(e: PointerEvent<HTMLDivElement>) {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const delta = d.x - e.clientX;
    if (!turn && Math.abs(delta) <= dragThreshold(!!d.photo)) return;
    const target = step(current, Math.sign(delta) || d.direction, single);
    if (target === current) return setTurn(null);
    if (!d.started) {
      d.started = true;
      sound.playPaper();
    }
    setTurn({ to: target, fraction: Math.min(1, Math.abs(delta) / d.width), settling: false });
  }

  function end(e: PointerEvent<HTMLDivElement>) {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    if (e.type !== "pointerup") {
      if (d.started) sound.cancelPaper();
      if (turn) setTurn({ ...turn, fraction: 0, settling: true, ms: 240 });
      return;
    }
    const delta = d.x - e.clientX;
    if (!turn && d.started) return sound.cancelPaper();
    if (!turn && d.photo && Math.abs(delta) <= dragThreshold(true)) {
      select(pages.flat().find(photo => photo.id === d.photo) ?? null);
      return;
    }
    if (!turn) return navigate(Math.abs(delta) > 15 ? Math.sign(delta) : d.direction);
    const commit = Math.abs(delta) > Math.min(55, d.width * 0.12) &&
      step(current, Math.sign(delta), single) === turn.to;
    if (commit) sound.updateMusic(turn.to);
    else sound.cancelPaper();
    const target = commit ? 1 : 0;
    const ms = Math.max(140, Math.abs(target - turn.fraction) * duration);
    setTurn({ ...turn, fraction: target, settling: true, ms });
  }

  const shift = -25 * coverAmount(0);
  const left = current === 0 ? -1 : current;
  const right = current === last ? -1 : current === 0 ? 0 : current + 1;
  const front = from === 0 ? from : from + 1;
  // Keep the same keyed face mounted before, during and after a turn.
  const sheets = turn ? [to, from] : [current];

  return (
    <div className={s.desk} data-single={single}>
      <div ref={book} data-closed={from === 0 && !turn} className={s.book} style={{
        transform: single ? `translateY(${-18 * closing}%) scale(${1 - .26 * closing})` : `translateX(${shift}%)`,
        transitionDuration: timing,
      }} onPointerDown={start} onPointerMove={move} onPointerUp={end}
        onClick={e => {
          if (e.detail || turn) return;
          const id = (e.target as Element).closest<HTMLButtonElement>("button[data-photo]")?.dataset.photo;
          if (id) select(pages.flat().find(photo => photo.id === id) ?? null);
        }}
        onPointerCancel={end} onLostPointerCapture={end}>
        {single ? (
          sheets.map(index => {
            const angle = turn && index === from ? progress * 90 : 0;
            // Undo the same rotation on back navigation. Parity only affects the printed fold.
            return (
              <div key={index} className={s.sheet} inert={index !== current}
                style={{
                  transformOrigin: "left",
                  transform: `perspective(200vw) rotateY(${-angle}deg)`,
                  transitionDuration: timing,
                  "--shade": angle / 90,
                } as CSSProperties}>
                <Face pages={pages} page={index} />
              </div>
            );
          })
        ) : (
          <>
            <div className={s.base}><Face pages={pages} page={turn ? (from || -1) : left} /></div>
            <div className={s.baseRight}><Face pages={pages} page={turn ? (to === last ? -1 : to + 1) : right} /></div>
          </>
        )}
        {!single && turn && (
          <div className={s.leaf} inert style={{
            transform: "rotateY(" + (-180 * progress) + "deg)",
            transitionDuration: timing,
          }}>
            <div className={s.recto}><Face pages={pages} page={front} /></div>
            <div className={s.verso}><Face pages={pages} page={to} /></div>
          </div>
        )}
      </div>
      {from === 0 && <p className={s.hint} style={{ opacity: coverAmount(0), transitionDuration: timing }}>↻ &nbsp; Putar layar untuk menikmati dua halaman sekaligus.</p>}
      {to === last && <aside className={s.ending} inert={!!turn} style={{ opacity: closing, translate: "0 " + ((1 - closing) * 12) + "%", transitionDuration: timing }}>
        <p>Perjalanannya selesai.<br />Ceritanya masih bisa kamu tulis.</p>
        <a href="/kesan-pesan" onClick={sound.stop}>Tulis kesan dan pesan →</a>
        <button onClick={() => { sound.stop(); setPage(0); }}>Baca ulang</button>
      </aside>}
      <nav className={current === 0 ? s.coverControls : s.controls} aria-label="Navigasi buku">
        {current > 0 && <button onClick={() => navigate(-1)} aria-label="Sebelumnya">‹</button>}
        <span aria-live="polite">{current === 0 ? "Buka buku" : current === last ? "Sampul belakang" :
          months[Math.floor((current - 1) / 2)] + " · " + current + (single ? "" : "–" + (current + 1))}</span>
        {current < last && <button onClick={() => navigate(1)} aria-label={current ? "Berikutnya" : "Buka buku"}>›</button>}
      </nav>
      <button type="button" className={s.sound} aria-pressed={!sound.muted}
        aria-label="Suara buku" title={sound.muted ? "Aktifkan suara" : "Bisukan suara"}
        onClick={() => sound.toggle(next !== 0)}>
        <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"
          fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3 9H7L12 5V19L7 15H3Z" />
          <path d={sound.muted ? "M16 10L21 15M21 10L16 15" : "M16 9Q19 12 16 15M19 6Q25 12 19 18"} />
        </svg>
      </button>
      {selected && <PhotoViewer photos={pages.flat()} initial={selected} onClose={() => select(null)} />}
    </div>
  );
}
