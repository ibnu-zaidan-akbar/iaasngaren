export type Profile = { id: string; display_name: string };
export type Kind = "text" | "video";
export type Post = { profileId: string; kind: Kind; message?: string; url?: string; published: boolean };

export class SessionChanged extends Error {
  constructor() { super("Sesi berakhir atau profil berubah. Masuk lagi untuk melanjutkan."); }
}

export async function api<T>(path: string, body?: object, profile?: Profile): Promise<T> {
  const res = await fetch("/api/team/" + path, {
    method: body ? "POST" : "GET", cache: "no-store",
    headers: body ? { "Content-Type": "application/json", ...(profile && { "X-Team-Profile": profile.id }) } : undefined,
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(45000),
  }).catch(() => { throw Error("Koneksi terputus. Periksa kembali suratmu sebelum mencoba lagi."); });
  if (res.status === 401 && path !== "auth/login") throw new SessionChanged();
  if (!res.ok) {
    const messages: Record<number, string> = {
      400: "Periksa kembali isianmu.",
      401: "Nama atau kode kelompok tidak cocok.",
      403: "Alamat situs belum sesuai dengan pengaturan Team.",
      404: "Konten tidak ditemukan. Buka kembali editor.",
      409: "Tiket unggahan kedaluwarsa. Pilih ulang video.",
      422: "Video ditolak. Coba MP4 berdurasi maksimal 10 menit dan maksimal 60 MB.",
      429: path === "auth/login" ? "Terlalu banyak percobaan. Coba lagi dalam 10 menit." :
        "Batas unggahan tercapai. Coba lagi dalam satu jam.",
    };
    throw Error(messages[res.status] ?? "Layanan Team belum tersedia. Coba lagi nanti.");
  }
  return res.json();
}

export async function session() {
  return (await api<{ member: Profile | null }>("auth/session")).member;
}

export async function mine(profile: Profile) {
  const { items } = await api<{ items: Post[] }>("content?scope=mine");
  if (items.some(item => item.profileId !== profile.id)) throw new SessionChanged();
  return items;
}

type Ticket = { ticket: string; url: string; fields: Record<string, string | number> };
export async function uploadVideo(profile: Profile, file: File, progress: (value: number) => void) {
  const { ticket, url, fields } = await api<Ticket>("content", { action: "reserve", bytes: file.size }, profile);
  const form = new FormData();
  for (const [key, value] of Object.entries(fields)) form.append(key, String(value));
  form.append("file", file);
  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", url);
    xhr.timeout = 600000;
    const fail = () => reject(Error("Unggahan gagal. Coba lagi dengan koneksi stabil atau video yang lebih kecil."));
    xhr.upload.onprogress = e => {
      if (e.lengthComputable) progress(Math.round(100 * e.loaded / e.total));
    };
    xhr.onerror = xhr.ontimeout = xhr.onabort = fail;
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) return resolve();
      let detail = "";
      try { detail = JSON.parse(xhr.responseText)?.error?.message ?? ""; } catch {}
      reject(Error(detail ? `Unggahan gagal (${xhr.status}): ${detail}` :
        "Unggahan gagal. Coba lagi dengan koneksi stabil atau video yang lebih kecil."));
    };
    xhr.send(form);
  });
  return ticket;
}
