"use client";

import { useEffect, useRef, useState } from "react";
import { api, checkProfile, mine, session, SessionChanged, uploadVideo,
  type Kind, type Post, type Profile } from "./memberApi";
import s from "./member.module.css";

export function MemberButton() {
  const [open, setOpen] = useState(false);
  return <>
    <button className={s.profile} aria-label="Profil anggota" aria-haspopup="dialog"
      onClick={() => setOpen(true)}>
      <svg width="26" height="26" viewBox="0 0 32 32" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2">
        <circle cx="16" cy="11" r="5"/>
        <path d="M6 26c0-11 20-11 20 0" strokeLinecap="round"/>
      </svg>
    </button>
    {open && <MemberEditor close={() => setOpen(false)} />}
  </>;
}

function MemberEditor({ close }: { close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [member, setMember] = useState<Profile | null>(null);
  const [posts, setPosts] = useState<Post[]>([]);
  const [kind, setKind] = useState<Kind>("text");
  const [message, setMessage] = useState("");
  const [video, setVideo] = useState<{ file: File; src: string } | null>(null);
  const [validated, setValidated] = useState(false);
  const [status, setStatus] = useState("Menyiapkan profil...");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [retry, setRetry] = useState(0);
  const [recovery, setRecovery] = useState("");
  const [preview, setPreview] = useState(false);
  const post = posts.find(item => item.kind === kind);
  const saved = posts.find(item => item.kind === "text")?.message ?? "";
  const dirty = message !== saved || !!video || !!recovery;
  const writing = kind === "text";
  const label = writing ? "Tulisan" : "Video";
  const length = [...message.trim()].length;

  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    let active = true;
    async function load() {
      if (process.env.NODE_ENV === "development" &&
          Number(new URLSearchParams(location.search).get("preview")) > 0) {
        setPreview(true);
        return;
      }
      const profile = await session();
      if (!active) return;
      if (profile) {
        const items = await mine(profile);
        if (!active) return;
        setPosts(items);
        setMessage(items.find(item => item.kind === "text")?.message ?? "");
        setMember(profile);
      } else {
        const data = await api<{ profiles: Profile[] }>("profiles");
        if (!data.profiles.length) throw Error("Belum ada profil anggota aktif.");
        if (active) setProfiles(data.profiles);
      }
    }
    load().catch(e => { if (active) setError(e.message); })
      .finally(() => { if (active) setStatus(""); });
    return () => { active = false; element.close(); };
  }, [retry]);

  useEffect(() => () => { if (video) URL.revokeObjectURL(video.src); }, [video]);
  useEffect(() => {
    if (!dirty) return;
    function warn(e: BeforeUnloadEvent) { e.preventDefault(); e.returnValue = true; }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  function canLeave() {
    return !status && (!dirty || window.confirm("Perubahan belum disimpan. Buang perubahan?"));
  }
  function dismiss() { if (canLeave()) close(); }
  function clear() { setNotice(""); setError(""); }
  function reload() {
    if (!canLeave()) return;
    clear();
    setRecovery("");
    setMember(null);
    setMessage("");
    setPosts([]);
    setVideo(null);
    setKind("text");
    setProfiles([]);
    setStatus("Menyiapkan profil...");
    setRetry(n => n + 1);
  }

  async function run(info: string, task: () => Promise<void>) {
    if (status) return;
    clear();
    setStatus(info);
    try { await task(); }
    catch (e) {
      if (e instanceof SessionChanged) {
        if (saved !== message && message.trim()) setRecovery(message);
        setMember(null);
        setProfiles([]);
        setPosts([]);
        setVideo(null);
        setMessage("");
      }
      setError(e instanceof Error ? e.message : "Coba lagi nanti.");
    } finally { setStatus(""); }
  }

  function login(form: HTMLFormElement) {
    const data = new FormData(form);
    void run("Memeriksa kode...", async () => {
      const { member } = await api<{ member: Profile }>("auth/login", {
        profileId: data.get("profile"), code: data.get("code"),
      });
      form.reset();
      setProfiles([]);
      const items = await mine(member);
      setPosts(items);
      setMessage(items.find(item => item.kind === "text")?.message ?? "");
      setMember(member);
    });
  }

  function pick(file?: File) {
    clear();
    setValidated(false);
    setVideo(null);
    if (!file) return;
    if (!file.size || file.size > 100000000 || !file.type.startsWith("video/")) {
      setError("Pilih video berukuran maksimal 100 MB.");
      return;
    }
    setVideo({ file, src: URL.createObjectURL(file) });
  }

  function change(action: "save" | "publish" | "delete", published = true) {
    if (!member || status) return;
    const deleting = action === "delete";
    if (deleting && !window.confirm("Hapus " + label.toLowerCase() + " dan perubahan pada bagian ini secara permanen?")) return;
    if (!deleting && !published && post?.published &&
        !window.confirm(label + " yang terbit akan digantikan oleh draf dan tidak terlihat oleh publik. Lanjutkan?")) return;
    if (action === "save" && !writing && video && post && !window.confirm("Ganti video lama dengan video ini?")) return;
    void run("Menyimpan...", async () => {
      await checkProfile(member);
      if (action !== "save") {
        await api("content", deleting ? { action, kind } : { action, kind, published });
      } else if (writing) {
        await api("content", { action, message: message.trim(), published });
      } else {
        if (!video || !validated) return;
        setStatus("Mengunggah video...");
        const ticket = await uploadVideo(video.file, n => setStatus(n < 100 ? "Mengunggah " + n + "%" : "Memproses video..."));
        await checkProfile(member);
        await api("content", { action: "finish", ticket, published });
      }
      window.dispatchEvent(new Event("ngaren:letters-changed"));
      const updated = await mine(member);
      setPosts(updated);
      if (writing) setMessage(updated.find(item => item.kind === "text")?.message ?? "");
      else setVideo(null);
      setNotice(label + (deleting ? " dihapus." : published ? " sudah terbit." : " tersimpan sebagai draf."));
    });
  }

  const changed = writing ? saved !== message.trim() : !!video;
  const ready = writing ? length > 0 && length <= 3000 : video ? validated : !!post;
  const src = video?.src || post?.url;

  return <dialog className={s.panel} ref={dialog} aria-labelledby="member-heading"
    onCancel={e => { e.preventDefault(); dismiss(); }}
    onClick={e => { if (e.target === dialog.current) dismiss(); }}>
    <div className={s.paper}>
      <button className={s.close} aria-label="Tutup editor" disabled={!!status} onClick={dismiss}>&times;</button>
      <span className={s.mark}>IAAS NGAREN</span>
      <h2 id="member-heading">{member ? "Suratku" : "Ruang Anggota"}</h2>
      {preview ? <p>Ini galeri contoh. <a href="/team?preview=0">Buka halaman asli untuk menulis surat</a>.</p> :
        member ? <>
          <div className={s.identity}><strong>{member.display_name}</strong>
            <button disabled={!!status} onClick={() => {
              if (canLeave()) void run("Keluar...", async () => { await api("auth/logout", {}); close(); });
            }}>Keluar</button>
          </div>
          <fieldset disabled={!!status}>
            <div className={s.tabs}>
              {(["text", "video"] as const).map(k => {
                const item = posts.find(p => p.kind === k);
                return <button key={k} aria-pressed={k === kind} onClick={() => { clear(); setKind(k); }}>
                  {k === "text" ? "Tulisan" : "Video"}
                  <small>{item ? item.published ? "Terbit" : "Draf" : "Kosong"}</small>
                </button>;
              })}
            </div>
            {writing ? <>
              <label htmlFor="message">Kesan dan pesan</label>
              <textarea id="message" rows={6} placeholder="Masih ingat waktu kita..." value={message}
                onChange={e => { clear(); setMessage(e.target.value); }} />
              <small className={length > 3000 ? s.error : s.count}>{length} / 3000</small>
            </> : <>
              {src && <video key={src} controls playsInline preload="metadata" src={src}
                onLoadedMetadata={e => {
                  if (!video) return;
                  const { duration, videoWidth } = e.currentTarget;
                  if (!videoWidth || !(duration > 0 && duration <= 120)) setError("Pilih video berdurasi maksimal 2 menit.");
                  else setValidated(true);
                }}
                onError={() => { setValidated(false); setError(video ? "Video tidak dapat dibaca. Coba format MP4." : "Buka ulang editor untuk memuat video."); }} />}
              <label className={s.file}>
                {src ? "Pilih video lain" : "Pilih video"}
                <input type="file" id="upload" accept="video/*" onChange={e => {
                  pick(e.target.files?.[0]);
                  e.target.value = "";
                }} />
              </label>
              {video && <>
                <small className={s.filename}>{video.file.name}</small>
                <button className={s.link} onClick={() => pick()}>Batalkan pilihan</button>
              </>}
              <small>Maksimal 2 menit dan 100 MB. Disarankan MP4.</small>
            </>}
            <p>Semua orang bisa melihat isi yang diterbitkan.</p>
            <div className={s.actions}>
              <button className={s.primary} disabled={!ready || (!changed && !!post?.published)}
                onClick={() => change(changed ? "save" : "publish")}>Terbitkan</button>
              <button disabled={!ready || (!changed && !post?.published)}
                onClick={() => change(changed ? "save" : "publish", false)}>Simpan draf</button>
            </div>
            {post && <button className={s.remove} onClick={() => change("delete")}>Hapus {label.toLowerCase()}</button>}
          </fieldset>
        </> : profiles.length ? <form onSubmit={e => { e.preventDefault(); login(e.currentTarget); }}>
          <p>Pilih namamu untuk menulis surat bagi teman-teman Ngaren.</p>
          <fieldset disabled={!!status}>
            <label htmlFor="profile">Nama anggota</label>
            <select name="profile" id="profile" defaultValue="" required>
              <option disabled value="">Pilih namamu</option>
              {profiles.map(p => <option value={p.id} key={p.id}>{p.display_name}</option>)}
            </select>
            <label htmlFor="code">Kode kelompok</label>
            <input type="password" id="code" name="code" autoComplete="off" maxLength={256} required />
            <button className={s.primary}>Masuk</button>
          </fieldset>
        </form> : !status && <button onClick={reload} className={s.link}>Muat ulang profil</button>}
      {recovery && <label>Salin tulisanmu sebelum masuk lagi
        <textarea readOnly value={recovery} onFocus={e => e.currentTarget.select()} />
      </label>}
    </div>
    <div className={s.feedback} role="status">
      {(status || notice) && <div className={s.status}>{status || notice}</div>}
      {error && <p className={s.error} role="alert">{error}</p>}
    </div>
  </dialog>;
}
