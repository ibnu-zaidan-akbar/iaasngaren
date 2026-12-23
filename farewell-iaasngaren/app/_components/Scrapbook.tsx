"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
import { last, months, spread, step } from "./book";
import s from "./Scrapbook.module.css";

function Face({ page }: { page: number }) {
  if (page < 0 || page > last) return null;
  if (page === 0) return <div className={s.front}><span>Buka buku ↗</span></div>;
  if (page === last) return <div className={s.back} />;
  return (
    <div className={page % 2 ? s.left : s.right}>
      {page % 2 === 1 && <h2>{months[Math.floor(page / 2)]}</h2>}
      <small>{String(page).padStart(2, "0")}</small>
    </div>
  );
}

type Turn = { to: number; fraction: number; settling: boolean };
const duration = 780;

export function Scrapbook() {
  const [page, setPage] = useState(0);
  const [single, setSingle] = useState(false);
  const [turn, setTurn] = useState<Turn | null>(null);
  const drag = useRef<{ x: number; id: number; width: number; direction: number } | null>(null);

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
  const closing = current === last && !turn;

  function navigate(direction: number) {
    if (turn || drag.current) return;
    const target = step(current, direction, single);
    if (target === current) return;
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
    const timer = setTimeout(() => {
      if (turn.fraction === 1) setPage(turn.to);
      setTurn(null);
    }, matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : duration);
    return () => clearTimeout(timer);
  }, [turn]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
        e.preventDefault();
        navigate(e.key === "ArrowRight" ? 1 : -1);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  function start(e: PointerEvent<HTMLDivElement>) {
    if (turn || !e.isPrimary || e.button !== 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const direction = current === 0 ? 1 : current === last ? -1 :
      e.clientX < rect.left + rect.width / 2 ? -1 : 1;
    drag.current = { x: e.clientX, id: e.pointerId, width: rect.width, direction };
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function move(e: PointerEvent<HTMLDivElement>) {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const delta = d.x - e.clientX;
    if (Math.abs(delta) < 6 && !turn) return;
    const target = step(current, Math.sign(delta) || d.direction, single);
    if (target === current) return setTurn(null);
    setTurn({ to: target, fraction: Math.min(1, Math.abs(delta) / d.width), settling: false });
  }

  function end(e: PointerEvent<HTMLDivElement>) {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    if (e.type !== "pointerup") return setTurn(null);
    const delta = d.x - e.clientX;
    if (!turn) return navigate(Math.abs(delta) > 15 ? Math.sign(delta) : d.direction);
    const commit = Math.abs(delta) > Math.min(55, d.width * 0.12);
    setTurn({ ...turn, fraction: commit ? 1 : 0, settling: true });
  }

  const shift = single ? 0 : -25 * ((current === 0 ? 1 - fraction : 0) + (next === 0 ? fraction : 0));
  const left = current === 0 ? -1 : current;
  const right = current === last ? -1 : current === 0 ? 0 : current + 1;
  const front = single || from === 0 ? from : from + 1;
  const hingeRight = single && front % 2 === 1;

  return (
    <div className={s.desk} data-single={single}>
      <div className={s.book} style={{
        transform: "translateX(" + shift + "%)",
        transitionDuration: turn?.settling ? duration + "ms" : "0ms",
      }} onPointerDown={start} onPointerMove={move} onPointerUp={end}
        onPointerCancel={end} onLostPointerCapture={end}>
        {single ? (
          <div className={s.base}><Face page={turn ? to : current} /></div>
        ) : (
          <>
            <div className={s.base}><Face page={turn ? (from || -1) : left} /></div>
            <div className={s.baseRight}><Face page={turn ? (to === last ? -1 : to + 1) : right} /></div>
          </>
        )}
        {turn && (
          <div className={s.leaf} aria-hidden="true" style={{
            transformOrigin: hingeRight ? "right" : "left",
            transform: "rotateY(" + (progress * (hingeRight ? 94 : single ? -94 : -180)) + "deg)",
            transitionDuration: turn.settling ? duration + "ms" : "0ms",
          }}>
            <div className={s.recto}><Face page={front} /></div>
            {!single && <div className={s.verso}><Face page={to} /></div>}
          </div>
        )}
      </div>
      {current === 0 && !turn && <p className={s.hint}>↻ &nbsp; Putar layar untuk menikmati dua halaman sekaligus.</p>}
      {closing && <aside className={s.ending}>
        <p>Perjalanannya selesai.<br />Ceritanya masih bisa kamu tulis.</p>
        <a href="/kesan-pesan">Tulis kesan dan pesan →</a>
        <button onClick={() => setPage(0)}>Baca ulang</button>
      </aside>}
      <nav className={current === 0 ? s.coverControls : s.controls} aria-label="Navigasi buku">
        {current > 0 && <button onClick={() => navigate(-1)} aria-label="Sebelumnya">‹</button>}
        <span aria-live="polite">{current === 0 ? "Buka buku" : current === last ? "Sampul belakang" :
          months[Math.floor((current - 1) / 2)] + " · " + current + (single ? "" : "–" + (current + 1))}</span>
        {current < last && <button onClick={() => navigate(1)} aria-label={current ? "Berikutnya" : "Buka buku"}>›</button>}
      </nav>
    </div>
  );
}
