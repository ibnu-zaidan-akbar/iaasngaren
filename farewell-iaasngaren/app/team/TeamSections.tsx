"use client";

import { useEffect, useRef, useState } from "react";
import { months as monthNames } from "../_components/book";
import type { Photo } from "../_components/photos";
import { usePhotoSource } from "../_components/usePhotoSource";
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

type Member = { id: string; display_name: string };
type Entry = { profileId: string; displayName: string; message?: string; url?: string };

export function Letters() {
  const [members, setMembers] = useState<Member[] | null>(null);
  const [selected, select] = useState<Member | null>(null);
  const [items, setItems] = useState<Entry[] | null>(null);
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);

  // Only load public data. Video links expire, so fetch them when opening a letter.
  useEffect(() => {

    const controller = new AbortController();
    const { signal } = controller;
    fetch("/api/team/content", { signal, cache: "no-store" })
      .then(response => {
        if (!response.ok) throw Error();
        return response.json();
      }).then(data => {
        if (signal.aborted) return;
        const entries: Entry[] = data.items;
        const senders = new Map<string, Member>();
        for (const entry of entries) {
          if (!entry.url && !entry.message?.trim()) continue;
          senders.set(entry.profileId, { id: entry.profileId, display_name: entry.displayName });
        }
        setMembers([...senders.values()]);
        if (selected) setItems(entries.filter(entry => entry.profileId === selected.id));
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
      {members?.map((member, index) => <button key={member.id} className={s.letter}
        onClick={() => { setError(false); setItems(null); select(member); }}>
        <span aria-hidden="true">{String(index + 1).padStart(2,"0")}</span>
        <b>{member.display_name}</b>
      </button>)}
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
