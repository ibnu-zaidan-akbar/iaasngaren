import { useState } from "react";
import s from "./team.module.css";

export type Member = { id: string; display_name: string; sample?: number };

const sketches = {
  mountain: "M3 48 34 17 44 27 53 20 84 48M19 33l8-3 2 4 6-9 6 10 6-4M37 45l16-19 9 11 5-2M18 49V37m-6 9 6-12 6 12M9 55V43M3 51l6-13 6 13M70 47l-7-7",
  camera: "M14 18h16l4-7h16l5 7h18v32H14zM16 24h16m22 0h17M20 17v-5h7v5M42 21a13 13 0 1 1-1 0M42 25a9 9 0 1 1-1 0M61 29h6m-6 4h6M8 16l-6-3m8-2L6 5M67 9l5-6m1 10 8-4",
  plane: "M36 15 82 4 64 42 54 29 42 39 44 24ZM44 24 82 4 54 29M42 39l7-12",
  tent: "M3 49 30 10l25 40-52-1M30 10l29 5 23 31-27 4M16 49l14-39 4 39m-11-4 6-19 2 18M22 51l15-41M2 41l6 2m65-18 4-7m0 10 6-3",
  sun: "M2 42q15-7 35-1t45-1M9 51q14-4 29 0t33-1M23 38a18 18 0 0 1 36 0M42 13V3M24 18l-6-9M14 28l-9-4M58 18l6-9m3 20 11-6",
  branch: "M20 55Q32 34 66 9M33 38Q13 30 21 13q13 8 12 25ZM47 25q-11-18-1-22 6 11 1 22M39 32q15 18 31 4-18-10-31-4M55 18q19 6 23-13-17 2-23 13M25 47q15-9 24 6-11 3-24-6",
  post: "M4 27a18 18 0 1 0 36 0 18 18 0 1 0-36 0M8 27a14 14 0 1 0 28 0 14 14 0 1 0-28 0M39 19c14-12 26 9 44-5M40 27c14-12 26 9 44-5M39 35c14-12 26 9 44-5M15 31l7-10 8 10",
};
const designs = [
  ["mountain","bl"],["camera","tl"],["branch","br"],["plane","tl"],
  ["post","tl"],["tent","bl"],["sun","tl"],["branch","bl"],
  ["plane","tr"],["mountain","br"],["sun","bl"],["post","tr"],
  ["camera","br"],["tent","bl"],["branch","tl"],
] as const;
const scallops = Array.from({length: 40}, (_, i) => {
  const angle = 2 * Math.PI * i / 40;
  return <circle key={i} cx={50 + 45 * Math.cos(angle)} cy={50 + 45 * Math.sin(angle)} r="4.8" />;
});

function Seal({ member, portrait }: { member: Member; portrait?: string }) {
  const [failed, setFailed] = useState(false);
  const i = member.sample;
  const initials = member.display_name.trim().split(/\s+/).slice(0, 2).map(w => w[0]).join("");
  return <span className={s.seal} aria-hidden="true">
    <svg viewBox="0 0 100 100" fill="#fff0d6">
      <circle cx="50" cy="50" r="47" />{scallops}
      <circle cx="50" cy="50" r="44.8" stroke="#982d20" strokeWidth="1.2" />
    </svg>
    {i !== undefined ? <span className={s.sample} style={{
      backgroundPosition: (i % 4) * 100 / 3 + "% " + Math.floor(i / 4) * 100 / 3 + "%",
    }} /> : portrait && !failed ?
      // The URL points to a Cloudinary thumbnail, already resized for the seal.
      // eslint-disable-next-line @next/next/no-img-element
      <img src={portrait} loading="lazy" decoding="async" alt="" onError={() => setFailed(true)} /> :
      <span className={s.initials}>{initials}</span>}
  </span>;
}

type Props = { member: Member; portrait?: string; read: boolean } & (
  | { open: (source: HTMLButtonElement) => void; children?: never }
  | { open?: never; children: React.ReactNode }
);

export function Envelope({ member, portrait, read, open, children }: Props) {
  // Keep decorations attached to their sender when another letter is published.
  const index = member.sample ?? (parseInt(member.id.slice(0, 8), 16) || 0) % designs.length;
  const [art, corner] = designs[index];
  const seal = <Seal member={member} portrait={portrait} />;
  const contents = <>
    {!open && children}
    <span className={s.face} aria-hidden="true"><span className={s.pocket} /></span>
    <span className={s.hinge} aria-hidden="true">
      <span className={s.flap} />
      {!open && <span className={s.upperSeal}>{seal}</span>}
    </span>
    <svg aria-hidden="true" className={s.sketch} data-corner={member.display_name.length > 10 && corner.startsWith("b") ? "tl" : corner} viewBox="0 0 88 60">
      <path d={sketches[art]} />
      {art === "plane" && <path strokeDasharray="4 5" d="M1 54Q30 58 25 42T16 42Q18 57 41 41" />}
    </svg>
    {index % 5 === 2 ? <span aria-hidden="true" className={s.pressed} /> :
     index % 5 === 0 && index !== 0 ? <span aria-hidden="true" className={s.tape} /> : null}
    {open ? seal : <span className={s.lowerSeal}>{seal}</span>}
    <b>{member.display_name}</b>
    {read && <>
      <span className={s.torn} aria-hidden="true" />
      <svg className={s.check} viewBox="0 0 32 32" aria-hidden="true">
        <path d="M3 18 Q8 21 11 27 Q18 14 29 5" />
      </svg>
      <span className="sr-only">Sudah dibaca</span>
    </>}
  </>;
  return open ? <button type="button" aria-haspopup="dialog" className={s.letter}
    onClick={e => open(e.currentTarget)} data-paper={index % 5}>{contents}</button> :
    <div className={s.letter} data-paper={index % 5}>{contents}</div>;
}
