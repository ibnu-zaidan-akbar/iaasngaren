import { usePhotoSource } from "./usePhotoSource";
import type { ReactNode } from "react";
import type { Photo } from "./photos";
import { JournalMarks } from "./JournalMarks";
import d from "./Decorations.module.css";

export function WashiTape() {
  return <i className={d.tape} aria-hidden="true" />;
}

export function Polaroid({ photo, tape = true }: { photo: Photo; tape?: boolean }) {
  const src = usePhotoSource(photo);
  return (
    <button type="button" className={d.print} data-photo={photo.id}
      aria-label={"Perbesar foto " + photo.caption} aria-haspopup="dialog">
      <span style={{ backgroundImage: "url(" + src + ")" }} />
      {tape && <WashiTape />}
    </button>
  );
}

export function FilmStrip({ photos }: { photos: Photo[] }) {
  return <div className={d.film}>
    {photos.map(photo => <Polaroid key={photo.id} photo={photo} tape={false} />)}
    <WashiTape />
  </div>;
}

export function HangingPhoto({ photo }: { photo: Photo }) {
  return <div className={d.hanging}>
    <Polaroid photo={photo} tape={false} />
    <i aria-hidden="true" />
  </div>;
}

export function Stamp() {
  return <div className={d.stamp} aria-hidden="true">IAAS<br />NGAREN
    <svg viewBox="0 0 40 28" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M0 6 C14 12 23 -1 39 5 M0 14 C14 20 23 7 39 13 M0 22 C14 28 23 15 39 21" />
    </svg>
  </div>;
}

export function TornPaper({ children }: { children: ReactNode }) {
  return <div className={d.paper}>{children}</div>;
}

export function Doodle({ camera = false, animate = false }: { camera?: boolean; animate?: boolean }) {
  return <svg aria-hidden="true" data-ink={animate ? "" : undefined} className={d.ink} viewBox="0 0 100 43" fill="none"
    stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" strokeLinecap="round">
    {camera ? <>
      <path d="M20 13l14-1 3-7 14-1 5 6 12-1 2 27-49 3z M21 19l47-4 M26 12V9h5v3 M76 10l6-7m-3 12 10-3m-9 9 7 3"/>
      <circle cx="46" cy="24" r="11" fill="#fae6cc"/><circle cx="46" cy="24" r="7"/>
    </> : <path d="M2 35L23 15l9 8L53 3l18 20 8-6 19 18M18 36L53 3 41 23l11-8 7 7-6-19M9 35l15-15m6 16 9-9m26-3 9 10M77 23l9 9"/>}
  </svg>;
}

const stops = [
  [["Unpad", 23, 93], ["Cileunyi", 33, 78], ["Bandung", 67, 65],
    ["Soreang", 49, 49], ["Ciwidey", 35, 31], ["Cipelah", 42, 6]],
  [["Rumah Umi Lilis", 89, 17], ["Kantor Kepala Desa", 77, 39],
    ["Rumah Pak Sukmana", 51, 48], ["Rumah Pak Syarif", 22, 75], ["View Curug Cipelah", 8, 87]],
] as const;

export function RouteMap({ village }: { village: boolean }) {
  const points = stops[village ? 1 : 0];
  const route = village ? "M89 17 Q80 20 77 39 T51 48 Q43 46 39 61 T22 75 L8 87" :
    "M23 93 Q34 89 33 78 T67 65 L49 49 Q33 38 35 31 T42 6";
  const mask = village ? "village-route" : "march-route";
  return <div data-route="" className={village ? d.village : d.trip}>
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <mask id={mask}>
          <path d={route} fill="none" stroke="white" strokeWidth="5" pathLength="1" strokeDasharray="1" />
        </mask>
      </defs>
      <path d={route} mask={"url(#" + mask + ")"} />
    </svg>
    <i data-traveler="" className={d.traveler} aria-hidden="true" hidden>
      <svg viewBox="0 0 36 28" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinejoin="round">
        {village ? <path fill="#ae3126" fillRule="evenodd"
          d="M18 26Q1 3 18 2Q35 3 18 26M15 10a3 3 0 1 0 6 0a3 3 0 1 0-6 0" /> :
          <><circle cx="8" cy="20" r="5" /><circle cx="28" cy="20" r="5" />
            <path d="M8 20L14 11H22L18 20H8L16 19L10 10H5M28 20L22 6H17M23 9H28" /></>}
      </svg>
    </i>
    {points.map(([label, x, y]) => <span key={label} style={{left: x + "%", top: y + "%"}}>
      <b>{label}</b>
    </span>)}
    {village && <em>3,7 km</em>}
  </div>;
}

// Page numbers match the photo inventory and the printed folios.
function Arrangement({ page, items }: { page: number; items: Photo[] }) {
  const prints = items.map(photo => <Polaroid key={photo.id} photo={photo} tape={page !== 4} />);
  switch (page) {
    case 1:
      return <>
        <RouteMap village={false} />
        <div className={d.roadside}>{prints}</div>
        <Doodle animate />
      </>;
    case 2:
      return <div className={d.collage}>{prints}</div>;
    case 3:
      return <><Doodle animate /><div className={d.panorama}>{prints}</div></>;
    case 4:
    case 14:
      return <TornPaper>{prints}</TornPaper>;
    case 5:
      return <><Doodle camera animate /><div className={d.strips}>
        <FilmStrip photos={items.slice(0, 3)} />
        <FilmStrip photos={items.slice(3)} />
      </div></>;
    case 6:
      return <div className={d.portrait}>{prints}</div>;
    case 7:
      return <div className={d.squares}>{prints}</div>;
    case 8:
      return <div className={d.lines}>
        {[0, 3].map(start => <div key={start}>{items.slice(start, start + 3).map(photo =>
          <HangingPhoto key={photo.id} photo={photo} />)}</div>)}
      </div>;
    case 9:
      return <>
        <RouteMap village />
        <div className={d.pairs}>{prints}</div>
      </>;
    case 10:
    case 13:
      return <div className={d.postcards}>{prints}</div>;
    case 11:
      return <div className={d.flags}>{prints}</div>;
    case 12:
      return <div className={d.pinwheel}>{prints}</div>;
    default:
      return null;
  }
}

export function PageArt({ page, items }: { page: number; items: Photo[] }) {
  const odd = page % 2 === 1;
  return (
    <div className={d.art} data-page={page} data-side={odd ? "left" : "right"}>
      {!odd && <Stamp />}
      <Arrangement page={page} items={items} />
      <JournalMarks page={page} />
      {!odd && (page === 12 ? <Doodle animate /> : <Doodle camera />)}
    </div>
  );
}
