"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import s from "./member.module.css";

const MemberEditor = dynamic(() => import("./MemberEditor"));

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
