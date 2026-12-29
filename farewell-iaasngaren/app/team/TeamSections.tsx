"use client";

import { useEffect, useRef, useState } from "react";
import type { Photo } from "../_components/photos";
import { usePhotoSource } from "../_components/usePhotoSource";
import type { GalleryPhoto } from "./galleryPhotos";
import { chooseOpening } from "./opening";
import { LetterReader } from "./LetterReader";
import { Envelope, type Member } from "./Envelope";
import s from "./team.module.css";

function Print({ photo, label, open }: { photo: Photo; label: string; open: () => void }) {
  const src = usePhotoSource(photo);
  return <button className={s.print} onClick={open} aria-label={"Perbesar foto " + label}>
    <span style={{ backgroundImage: "url(" + src + ")" }} />
    <em>{label}</em>
  </button>;
}

export function Modal({ close, children }: { close: () => void; children: React.ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => { dialog.current?.showModal(); }, []);
  return <dialog className={s.modal} ref={dialog} onClose={close} aria-label="Kenangan Ngaren"
    onClick={e => { if (e.target === dialog.current) dialog.current.close(); }}>
    <button className={s.close} onClick={() => dialog.current?.close()} aria-label="Tutup">×</button>
    {children}
  </dialog>;
}

export function LargePrint({ photo, expanded = false }: { photo: GalleryPhoto; expanded?: boolean }) {
  const src = usePhotoSource(photo, true);
  const [ratio, setRatio] = useState(1);
  if (expanded) return <figure>
    {/* The frame follows the image aspect ratio, including portrait photos. */}
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img src={src} alt={photo.caption || "Foto perjalanan Ngaren"}
      style={{ width: "min(var(--max-width), calc(var(--max-height) * " + ratio + "))" }}
      onLoad={({ currentTarget: img }) => setRatio(img.naturalWidth / img.naturalHeight)} />
    {photo.caption?.trim() && <figcaption>{photo.caption}</figcaption>}
  </figure>;
  return <figure><div style={{ backgroundImage: "url(" + src + ")" }} />
    {photo.caption?.trim() && <figcaption>{photo.caption}</figcaption>}</figure>;
}

export function Prints({ photos }: { photos: Photo[] }) {
  const [selected, select] = useState<Photo | null>(null);
  const [opening, setOpening] = useState<Photo[]>([]);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setOpening(chooseOpening(photos)));
    return () => cancelAnimationFrame(frame);
  }, [photos]);
  return <>
    {!opening.length && [0, 1, 2].map(i =>
      <div key={i} className={s.print} aria-hidden="true"><span /><em>&nbsp;</em></div>)}
    {opening.map(photo => <Print key={photo.id} photo={photo}
      label={photo.caption} open={() => select(photo)} />)}
    {selected && <Modal close={() => select(null)}><LargePrint photo={selected} /></Modal>}
  </>;
}

type Entry = { profileId: string; displayName: string; sample?: number; message?: string; url?: string };

async function publicLetters(signal: AbortSignal, profile?: string): Promise<Entry[]> {
  if (process.env.NODE_ENV === "development") {
    const count = new URLSearchParams(window.location.search).get("preview");
    if (profile === "preview-0" && !count) {
      const { sampleLetters } = await import("./preview");
      return sampleLetters(1);
    }
    if (count && /^(?:[1-9]|1[0-5])$/.test(count)) {
      const { sampleLetters } = await import("./preview");
      return sampleLetters(Number(count));
    }
  }
  const response = await fetch("/api/team/content?" + (profile ? "profile=" + encodeURIComponent(profile) : "view=senders"), { signal, cache: "no-store" });
  if (!response.ok) throw Error();
  const { items }: { items: Entry[] } = await response.json();
  if (!profile && process.env.NODE_ENV === "development" && items.length === 0 &&
      !new URLSearchParams(window.location.search).has("preview")) {
    const { sampleLetters } = await import("./preview");
    return sampleLetters(1);
  }
  return items;
}

export function Letters({ portraits }: { portraits: Record<string, string> }) {
  const [members, setMembers] = useState<Member[] | null>(null);
  const [selected, select] = useState<Member | null>(null);
  const [origin, setOrigin] = useState<{ button: HTMLButtonElement; read: boolean } | null>(null);
  const [items, setItems] = useState<Entry[] | null>(null);
  const [error, setError] = useState(false);
  const [read, setRead] = useState<Set<string>>(new Set());
  const [videoError, setVideoError] = useState(false);
  const [reload, setReload] = useState(0);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    function refresh() { setError(false); setRetry(value => value + 1); }
    window.addEventListener("ngaren:letters-changed", refresh);
    return () => window.removeEventListener("ngaren:letters-changed", refresh);
  }, []);

  // Only request a playback URL for the open letter. Closing needs no additional fetch.
  useEffect(() => {
    if (!selected) return;
    const controller = new AbortController();
    const { signal } = controller;
    publicLetters(signal, selected.id).then(entries => {
      if (!signal.aborted) setItems(entries.filter(entry => entry.profileId === selected.id));
    }).catch(() => { if (!signal.aborted) setError(true); });
    return () => controller.abort();
  }, [selected, reload]);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    publicLetters(signal).then(entries => {
      if (signal.aborted) return;
      const senders = new Map<string, Member>();
      for (const entry of entries) {
        senders.set(entry.profileId, { id: entry.profileId, display_name: entry.displayName, sample: entry.sample });
      }
      setMembers([...senders.values()]);
      const stored = new Set<string>();
      try {
        for (const id of senders.keys()) {
          if (localStorage.getItem("ngaren:letter:" + id) === "1") stored.add(id);
        }
      } catch {
        // Private browsing may block storage. Keep read markers in memory.
      }
      if (stored.size) setRead(previous => new Set([...previous, ...stored]));
    }).catch(() => { if (!signal.aborted) setError(true); });
    return () => controller.abort();
  }, [retry]);

  function markRead(id: string) {
    try { localStorage.setItem("ngaren:letter:" + id, "1"); } catch { /* Session only. */ }
    setRead(previous => previous.has(id) ? previous : new Set(previous).add(id));
  }

  function show(member: Member, button: HTMLButtonElement) {
    setOrigin({ button, read: read.has(member.id) });
    setError(false);
    setVideoError(false);
    setItems(null);
    select(member);
  }

  function finish(step: number) {
    if (step && members && origin) {
      const index = (members.findIndex(m => m.id === selected?.id) + step + members.length) % members.length;
      const button = origin.button.parentElement?.querySelectorAll("button")[index];
      if (button) {
        const rect = button.getBoundingClientRect();
        if (rect.top < 0 || rect.bottom > window.innerHeight)
          button.scrollIntoView({ behavior: "instant", block: "center" });
        show(members[index], button);
        return;
      }
    }
    setOrigin(null);
    setError(false);
    select(null);
  }

  const retryButton = <button className={s.retry} onClick={() => {
    setError(false);
    if (selected) setReload(i => i + 1);
    else setRetry(i => i + 1);
  }}>Muat ulang surat</button>;
  const video = items?.find(i => i.url);
  const text = items?.find(i => i.message);
  if (!selected && !error && members?.length === 0) return null;
  return <>
    <p>{error && !selected ? retryButton : !members ? "Menyiapkan surat…" : "Pilih amplop untuk membuka cerita."}</p>
    <div className={s.grid}>
      {members?.map(member => <Envelope key={member.id} member={member} read={read.has(member.id)} portrait={portraits[member.id]}
        open={button => show(member, button)} />)}
    </div>
    {selected && origin && <LetterReader key={selected.id} member={selected} source={origin.button}
      onRead={items?.length ? markRead : undefined} read={origin.read} portrait={portraits[selected.id]} multiple={(members?.length ?? 0) > 1} close={finish}>
      {error ? retryButton : !items ? "Membuka surat." : !items.length ? "Surat ini belum diterbitkan." : <>
        {video && <div className={s.film}>
          {videoError ? <button className={s.retry} onClick={() => {
            setVideoError(false);
            setItems(null);
            setReload(i => i + 1);
          }}>Muat ulang video</button> :
            <video controls playsInline preload="metadata" src={video.url} onError={() => setVideoError(true)} />}
        </div>}
        {text && <p className={s.message}>{text.message}</p>}
      </>}
    </LetterReader>}
  </>;
}
