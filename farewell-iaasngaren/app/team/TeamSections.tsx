"use client";

import { useEffect, useRef, useState } from "react";
import { months as monthNames } from "../_components/book";
import type { Photo } from "../_components/photos";
import { usePhotoSource } from "../_components/usePhotoSource";
import { Envelope, type Member } from "./Envelope";
import s from "./team.module.css";

function Print({ photo, label, open }: { photo: Photo; label: string; open: () => void }) {
  const src = usePhotoSource(photo);
  return <button className={s.print} onClick={open} aria-label={"Perbesar foto " + label}>
    <span style={{ backgroundImage: "url(" + src + ")" }} />
    <em>{label}</em>
  </button>;
}

function Modal({ close, children }: { close: () => void; children: React.ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => { dialog.current?.showModal(); }, []);
  return <dialog className={s.modal} ref={dialog} onClose={close} aria-label="Kenangan Ngaren"
    onClick={e => { if (e.target === dialog.current) dialog.current.close(); }}>
    <button className={s.close} onClick={() => dialog.current?.close()} aria-label="Tutup">×</button>
    {children}
  </dialog>;
}

function LargePrint({ photo }: { photo: Photo }) {
  const src = usePhotoSource(photo, true);
  return <figure><div style={{ backgroundImage: "url(" + src + ")" }} />
    <figcaption>{photo.caption}</figcaption></figure>;
}

export function Prints({ photos, months = false }: { photos: Photo[]; months?: boolean }) {
  const [selected, select] = useState<Photo | null>(null);
  return <>
    {photos.map(photo => <Print key={photo.id} photo={photo}
      label={months ? monthNames[photo.month] : photo.caption} open={() => select(photo)} />)}
    {selected && <Modal close={() => select(null)}><LargePrint photo={selected} /></Modal>}
  </>;
}

type Entry = { profileId: string; displayName: string; sample?: number; message?: string; url?: string };

async function publicLetters(signal: AbortSignal): Promise<Entry[]> {
  if (process.env.NODE_ENV === "development") {
    const count = new URLSearchParams(window.location.search).get("preview");
    if (count && /^(?:[1-9]|1[0-5])$/.test(count)) {
      const { sampleLetters } = await import("./preview");
      return sampleLetters(Number(count));
    }
  }
  const response = await fetch("/api/team/content", { signal, cache: "no-store" });
  if (!response.ok) throw Error();
  const { items }: { items: Entry[] } = await response.json();
  if (process.env.NODE_ENV === "development" && items.length === 0 &&
      !new URLSearchParams(window.location.search).has("preview")) {
    const { sampleLetters } = await import("./preview");
    return sampleLetters(1);
  }
  return items;
}

export function Letters({ portraits }: { portraits: Record<string, string> }) {
  const [members, setMembers] = useState<Member[] | null>(null);
  const [selected, select] = useState<Member | null>(null);
  const [items, setItems] = useState<Entry[] | null>(null);
  const [error, setError] = useState(false);
  const [read, setRead] = useState<Set<string>>(new Set());
  const [retry, setRetry] = useState(0);

  // Only load public data. Video links expire, so fetch them when opening a letter.
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    publicLetters(signal).then(entries => {
      if (signal.aborted) return;
      const senders = new Map<string, Member>();
      for (const entry of entries) {
        if (!entry.url && !entry.message?.trim()) continue;
        senders.set(entry.profileId, { id: entry.profileId, display_name: entry.displayName, sample: entry.sample });
      }
      setMembers([...senders.values()]);
      if (selected) setItems(entries.filter(entry => entry.profileId === selected.id));
      const opened = selected && senders.has(selected.id) ? selected.id : null;
      const stored = new Set<string>();
      try {
        for (const id of senders.keys()) {
          if (localStorage.getItem("ngaren:letter:" + id) === "1") stored.add(id);
        }
        if (opened) localStorage.setItem("ngaren:letter:" + opened, "1");
      } catch {
        // Private browsing may block storage. Keep read markers in memory.
      }
      setRead(previous => {
        const next = new Set([...previous, ...stored]);
        if (opened) next.add(opened);
        return next;
      });
    }).catch(() => { if (!signal.aborted) setError(true); });
    return () => controller.abort();
  }, [selected, retry]);

  const retryButton = <button className={s.retry} onClick={() => {
    setError(false);
    setRetry(i => i + 1);
  }}>Muat ulang surat</button>;
  const video = items?.find(i => i.url);
  const text = items?.find(i => i.message);
  if (!selected && !error && members?.length === 0) return null;
  return <>
    <p>{error && !selected ? retryButton : !members ? "Menyiapkan surat…" : "Pilih amplop untuk membuka cerita."}</p>
    <div className={s.grid}>
      {members?.map(member => <Envelope key={member.id} member={member} read={read.has(member.id)} portrait={portraits[member.id]}
        open={() => { setError(false); setItems(null); select(member); }} />)}
    </div>
    {selected && <Modal close={() => { setError(false); select(null); }}>
      <article>
        <h3>Dari {selected.display_name}</h3>
        {error ? retryButton : !items ? "Membuka surat…" : !items.length ? "Surat ini belum diterbitkan." : <>
          {video && <video controls playsInline preload="metadata" src={video.url} />}
          {text && <p>{text.message}</p>}
        </>}
      </article>
    </Modal>}
  </>;
}
