import Link from "next/link";
import "@fontsource/caveat/latin-600.css";
import { readCatalog } from "../_components/catalog";
import { Letters, Prints } from "./TeamSections";
import portraits from "./portraits.json";
import s from "./team.module.css";

export const metadata = { title: "Team · Journey Ngaren" };
export const revalidate = 60;

function Stars() {
  return <svg viewBox="0 0 64 90" aria-hidden="true" className={s.stars}>
    <path d="m25 4 6 17 20-2-15 12 8 18-17-10-15 13 5-19L2 24l18-2zM47 60l3 10 11 1-9 5 3 11-9-7-10 5 5-10-8-8 11 3z" />
  </svg>;
}

export default async function Team() {
  const catalog = await readCatalog();
  const cloud = process.env.CLOUDINARY_CLOUD_NAME;
  const photos: Record<string, string> = {};
  for (const [profileId, publicId] of Object.entries<string>(portraits)) {
    if (cloud && /^[a-zA-Z0-9_-]+$/.test(cloud) && /^ngaren\/portraits\/[a-zA-Z0-9_-]+$/.test(publicId))
      photos[profileId] = "https://res.cloudinary.com/" + cloud + "/image/upload/c_fill,g_face,w_360,h_360,f_auto,q_auto/" + publicId;
  }
  const opening = [catalog[8][3], catalog[9][0], catalog[0][1]];
  const highlights = [catalog[0][0], catalog[2][2], catalog[4][1], catalog[6][3],
    catalog[8][1], catalog[10][2], catalog[12][0]];

  return <main className={s.team}>
    <section className={s.opening} aria-label="Pembuka">
      <nav className={s.nav} aria-label="Navigasi Team">
        <Link href="/">← Journey Ngaren</Link>
        <a href="#surat">Surat</a>
        <a href="#galeri">Galeri</a>
      </nav>
      <div className={s.headline}>
        <Stars />
        <h1>Every journey is<br />made of <span>people.</span></h1>
        <Stars />
      </div>
      <div className={s.collage}>
        <Prints photos={opening} />
        <div className={s.flowers} aria-hidden="true" />
        <svg aria-hidden="true" className={s.plane} viewBox="0 0 190 92">
          <path strokeDasharray="6 6" d="M4 73Q76 104 82 52C84 15 29 57 78 62Q120 71 137 36" />
          <path d="M124 25 184 4 158 48 149 33 143 45 141 32ZM141 32 184 4 149 33" />
        </svg>
      </div>
      <a className={s.down} href="#surat">Lihat surat<span aria-hidden="true" /></a>
    </section>
    <section id="surat" aria-labelledby="letters-title" className={s.letters}>
      <h2 id="letters-title">Surat dari Kami</h2>
      <Letters portraits={photos} />
    </section>
    <section id="galeri" aria-labelledby="gallery-title" className={s.gallery}>
      <h2 id="gallery-title">Potongan Perjalanan</h2>
      <div className={s.strip}><Prints photos={highlights} months /></div>
    </section>
    <footer className={s.end}>
      <p>Some journeys end,<br />but the memories stay.</p>
      <small>IAAS NGAREN</small>
      <Link href="/">← Kembali ke buku</Link>
    </footer>
  </main>;
}
